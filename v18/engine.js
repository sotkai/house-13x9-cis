// ==ENGINE START==
/* Геометрия исходного плана 13 250 × 9 220 (мм, начало — наружный северо-западный угол,
   x — вправо, y — вниз по листу). Положения осей сняты с картинки и уточнены так,
   чтобы площади совпали с подписанными на плане. */
const SRC = { W: 13250, H: 9220, T: 500 };
const FOUND = { W: 13000, H: 9000 };
// наружные стены и фронтоны — блок 600 × 300 × 300 D500 (ред. 63, решение заказчика: 400 и 500 тяжело поднимать)
const WALL_T = 300;
// кладка стен: 8 целых рядов по 300 + 2 мм шва на растворе 20 мм и доборный ряд в полблока — 147 мм (блок 300 пилится
// пополам: 147 + пропил 5 + 147, обе половины в дело; решение заказчика 2026-11-02). Потолок комнат = −100 + кладка + пояс 250 + Мауэрлат 150 − 37
const MAS_H = 20 + 8 * 302 + 147;
const H_FULL = (MAS_H + 263) / 1000, H_CUT = 1.5;

// ось: [направление, координата центра (мм), толщина (мм)]
const LINES = {
  A: ['x', 5064, 120],   // кухня | комната 2
  BATH: ['x', 6245, 120],// левая стена санузлов
  P1: ['x', 8951, 120],  // комната 2/3 (верх) и санузлы | комната 1
  P3: ['x', 8346, 120],  // комната 2/3 (низ)
  WL: ['x', 10279, 120], // гардероб слева
  BR: ['x', 4023, 120],  // котельная справа
  CL: ['x', 5595, 0],    // торец перегородки шкафа в прихожей
  VB: ['x', 1886, 0],    // край вентблока
  WB: ['y', 3827, 250],  // несущая стена между спальнями и холлом
  WC: ['y', 5214, 120],  // холл | санузел, комната 1
  WD: ['y', 5405, 120],  // гардероб снизу
  J: ['y', 2124, 120],   // уступ между комнатами 2 и 3
  BM: ['y', 7032, 120],  // между санузлами
  BT: ['y', 6758, 120],  // котельная сверху
  CS: ['y', 6162, 120],  // перегородка шкафа в прихожей
  VBB: ['y', 7083, 0]    // низ вентблока
};

const WALLS = [
  { id: 'N', x: ['L-', 'R+'], y: ['T-', 'T+'], dir: 'x', outer: true },
  { id: 'S', x: ['L-', 'R+'], y: ['B-', 'B+'], dir: 'x', outer: true },
  { id: 'W', x: ['L-', 'L+'], y: ['T+', 'B-'], dir: 'y', outer: true },
  { id: 'E', x: ['R-', 'R+'], y: ['T+', 'B-'], dir: 'y', outer: true },
  { id: 'A', x: ['A-', 'A+'], y: ['T+', 'WB-'], dir: 'y' },
  { id: 'WB', x: ['A-', 'R-'], y: ['WB-', 'WB+'], dir: 'x', bearing: true },
  { id: 'P1up', x: ['P1-', 'P1+'], y: ['T+', 'J+'], dir: 'y' },
  { id: 'J', x: ['P3-', 'P1+'], y: ['J-', 'J+'], dir: 'x' },
  { id: 'P3', x: ['P3-', 'P3+'], y: ['J-', 'WB-'], dir: 'y' },
  { id: 'WC', x: ['BATH-', 'WL-'], y: ['WC-', 'WC+'], dir: 'x' },
  { id: 'WL', x: ['WL-', 'WL+'], y: ['WB+', 'WD+'], dir: 'y' },
  { id: 'WD', x: ['WL+', 'R-'], y: ['WD-', 'WD+'], dir: 'x' },
  { id: 'BATH', x: ['BATH-', 'BATH+'], y: ['WC-', 'B-'], dir: 'y' },
  { id: 'P1low', x: ['P1-', 'P1+'], y: ['WC-', 'B-'], dir: 'y' },
  { id: 'BM', x: ['BATH+', 'P1-'], y: ['BM-', 'BM+'], dir: 'x' },
  { id: 'BR', x: ['BR-', 'BR+'], y: ['CS-', 'B-'], dir: 'y' },
  { id: 'BT', x: ['L+', 'BR-'], y: ['BT-', 'BT+'], dir: 'x' },
  { id: 'VENT', x: ['L+', 'VB'], y: ['BT+', 'VBB'], dir: 'x', vent: true },
  { id: 'CS', x: ['CL', 'BATH-'], y: ['CS-', 'CS+'], dir: 'x' }
];

// проёмы: центр по оси стены в исходных мм, ширина и высоты не меняются
const OPENINGS = [
  { id: 'ОК-06', wall: 'N', c: 3107, w: 2180, sill: 800, top: 2200, kind: 'win' },
  { id: 'ОК-05', wall: 'N', c: 7001, w: 1650, sill: 800, top: 2200, kind: 'win' },
  { id: 'ОК-04', wall: 'N', c: 10631, w: 1650, sill: 800, top: 2200, kind: 'win' },
  { id: 'ОК-01', wall: 'S', c: 2262, w: 1000, sill: 1300, top: 2200, kind: 'win' },
  { id: 'Д-1', wall: 'S', c: 4803, w: 1050, sill: 0, top: 2100, kind: 'door' },
  { id: 'ОК-02', wall: 'S', c: 8110, w: 1000, sill: 1300, top: 2200, kind: 'win' },
  { id: 'ОК-03', wall: 'S', c: 10631, w: 1650, sill: 800, top: 2200, kind: 'win' },
  { id: 'ОК-07', wall: 'W', c: 5323, w: 1360, sill: 1000, top: 2200, kind: 'win' },
  { id: 'Д-3', wall: 'WB', c: 7720, w: 900, sill: 0, top: 2100, kind: 'door' },
  { id: 'Д-4', wall: 'WB', c: 9641, w: 900, sill: 0, top: 2100, kind: 'door' },
  { id: 'Д-5', wall: 'WC', c: 7760, w: 800, sill: 0, top: 2100, kind: 'door' },
  { id: 'Д-6', wall: 'WC', c: 9648, w: 900, sill: 0, top: 2100, kind: 'door' },
  { id: 'проём', wall: 'WD', c: 10862, w: 800, sill: 0, top: 2100, kind: 'door' },
  { id: 'Д-2', wall: 'BR', c: 8179, w: 800, sill: 0, top: 2100, kind: 'door' },
  { id: 'Д-7', wall: 'P1low', c: 8186, w: 800, sill: 0, top: 2100, kind: 'door' }
];

const ROOMS = [
  { id: 'kitchen', name: 'Кухня-гостиная', label: 29.84, floor: 'stone',
    poly: [['L+', 'T+'], ['A-', 'T+'], ['A-', 'WB+'], ['BATH-', 'WB+'], ['BATH-', 'CS-'], ['BR-', 'CS-'], ['BR-', 'BT-'], ['L+', 'BT-']],
    box: ['L+', 'A-', 'T+', 'BT-'] },
  { id: 'room1', name: 'Комната №1', label: 12.40, floor: 'wood',
    poly: [['P1+', 'WC+'], ['WL-', 'WC+'], ['WL-', 'WD+'], ['R-', 'WD+'], ['R-', 'B-'], ['P1+', 'B-']],
    box: ['P1+', 'R-', 'WC+', 'B-'] },
  { id: 'room2', name: 'Комната №2', label: 11.07, floor: 'wood',
    poly: [['A+', 'T+'], ['P1-', 'T+'], ['P1-', 'J-'], ['P3-', 'J-'], ['P3-', 'WB-'], ['A+', 'WB-']],
    box: ['A+', 'P1-', 'T+', 'WB-'] },
  { id: 'room3', name: 'Комната №3', label: 12.89, floor: 'wood',
    poly: [['P1+', 'T+'], ['R-', 'T+'], ['R-', 'WB-'], ['P3+', 'WB-'], ['P3+', 'J+'], ['P1+', 'J+']],
    box: ['P3+', 'R-', 'T+', 'WB-'] },
  { id: 'hall', name: 'Холл', label: 4.85, floor: 'stone',
    poly: [['BATH-', 'WB+'], ['WL-', 'WB+'], ['WL-', 'WC-'], ['BATH-', 'WC-']],
    box: ['BATH-', 'WL-', 'WB+', 'WC-'] },
  { id: 'entry', name: 'Прихожая', label: 5.43, floor: 'stone',
    poly: [['BR+', 'CS-'], ['CL', 'CS-'], ['CL', 'CS+'], ['BATH-', 'CS+'], ['BATH-', 'B-'], ['BR+', 'B-']],
    box: ['BR+', 'BATH-', 'CS-', 'B-'] },
  { id: 'wardrobe', name: 'Гардероб', label: 3.36, floor: 'stone',
    poly: [['WL+', 'WB+'], ['R-', 'WB+'], ['R-', 'WD-'], ['WL+', 'WD-']],
    box: ['WL+', 'R-', 'WB+', 'WD-'] },
  { id: 'bath1', name: 'С/У (ванна)', label: 4.39, floor: 'tile',
    poly: [['BATH+', 'WC+'], ['P1-', 'WC+'], ['P1-', 'BM-'], ['BATH+', 'BM-']],
    box: ['BATH+', 'P1-', 'WC+', 'BM-'] },
  { id: 'bath2', name: 'С/У (душ)', label: 4.21, floor: 'tile',
    poly: [['BATH+', 'BM+'], ['P1-', 'BM+'], ['P1-', 'B-'], ['BATH+', 'B-']],
    box: ['BATH+', 'P1-', 'BM+', 'B-'] },
  { id: 'boiler', name: 'Котельная', label: 6.22, floor: 'tech',
    poly: [['L+', 'VBB'], ['VB', 'VBB'], ['VB', 'BT+'], ['BR-', 'BT+'], ['BR-', 'B-'], ['L+', 'B-']],
    box: ['L+', 'BR-', 'BT+', 'B-'] }
];

const PORCH = { c: 4803, w: 2600, d: 1600, label: 4.16 };

function makeFrame(W, H, T) {
  const sx = (W - 2 * T) / (SRC.W - 2 * SRC.T);
  const sy = (H - 2 * T) / (SRC.H - 2 * SRC.T);
  const mx = v => T + (v - SRC.T) * sx;
  const my = v => T + (v - SRC.T) * sy;
  const outer = { 'L-': 0, 'L+': T, 'R-': W - T, 'R+': W, 'T-': 0, 'T+': T, 'B-': H - T, 'B+': H };
  function f(ref) {
    if (ref in outer) return outer[ref];
    const m = /^([A-Z][A-Z0-9]*)([+-]?)$/.exec(ref);
    const ln = LINES[m[1]];
    const c = ln[0] === 'x' ? mx(ln[1]) : my(ln[1]);
    return m[2] === '-' ? c - ln[2] / 2 : m[2] === '+' ? c + ln[2] / 2 : c;
  }
  return { W, H, T, sx, sy, mx, my, f };
}

function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}
function polyCentroid(p) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    const k = x1 * y2 - x2 * y1;
    a += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k;
  }
  a /= 2;
  return [cx / (6 * a), cy / (6 * a)];
}
function inPoly(p, x, y) {
  // вызывается десятки тысяч раз при расчёте сетей — без деструктуризации, так быстрее
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j], yi = a[1], yj = b[1];
    if ((yi > y) !== (yj > y) && x < (b[0] - a[0]) * (y - yi) / (yj - yi) + a[0]) ins = !ins;
  }
  return ins;
}

function buildLayout(T, W = FOUND.W, H = FOUND.H, variant = 'project') {
  if (variant === 'fbs') return buildFbs(T, W, H);
  const F = makeFrame(W, H, T);
  const f = F.f;
  const walls = WALLS.map(w => ({
    id: w.id, dir: w.dir, outer: !!w.outer, vent: !!w.vent, bearing: !!w.bearing,
    x0: f(w.x[0]), x1: f(w.x[1]), y0: f(w.y[0]), y1: f(w.y[1]), openings: []
  }));
  const byId = Object.fromEntries(walls.map(w => [w.id, w]));
  for (const o of OPENINGS) {
    const w = byId[o.wall];
    const c = w.dir === 'x' ? F.mx(o.c) : F.my(o.c);
    w.openings.push({ id: o.id, a: c - o.w / 2, b: c + o.w / 2, sill: o.sill, top: o.top, kind: o.kind });
  }
  const rooms = ROOMS.map(r => {
    const poly = r.poly.map(([a, b]) => [f(a), f(b)]);
    const box = [f(r.box[1]) - f(r.box[0]), f(r.box[3]) - f(r.box[2])];
    return { id: r.id, name: r.name, label: r.label, floor: r.floor, poly,
      area: polyArea(poly) / 1e6, centroid: polyCentroid(poly), box };
  });
  const dims = [];
  for (const r of rooms) dims.push(...roomDims(r, walls));
  const pc = F.mx(PORCH.c);
  const porch = { x0: pc - PORCH.w / 2, x1: pc + PORCH.w / 2, y0: H, y1: H + PORCH.d, area: PORCH.w * PORCH.d / 1e6 };
  const faces = { Bo: f('B-'), boilerE: f('BR-'), BTp: f('BT+'), BTm: f('BT-'), BMp: f('BM+'),
    P1m: f('P1-'), Lp: f('L+'), VB: f('VB'), ok7: F.my(OPENINGS.find(o => o.id === 'ОК-07').c),
    panelY: f('BT+') + 450, panelRef: 'N', yk: (f('CS-') + f('BT-')) / 2 };
  return { variant: 'project', F, W, H, T, walls, rooms, dims, porch, utils: buildUtils(W, H, faces),
    strips: fbsStrips(W, H), inner: [W - 2 * T, H - 2 * T] };
}

/* Фундамент пользователя (эскиз: 13 × 9 м, ленты ФБС около 0,4–0,45 м).
   План повёрнут так: поперечная лента — у западного торца, продольная идёт от неё
   к восточному торцу, ближе к южной стене. Координаты от северо-западного угла, мм. */
const FBS = {
  outer: 450,                       // наружные ленты
  cross: { x0: 4500, x1: 4900 },    // поперечная: 4 500 мм от западного края до грани
  long: { y0: 4580, y1: 4980 },     // продольная: 4 020 мм от южного края до грани
  bearing: 250,                     // несущие стены на лентах
  hall: 1135,                       // коридор: 1 050 + 85 мм
  entry: 1695,                      // прихожая в чистоте
  room1: 3300,                      // комната №1 по ширине
  bath1D: 1693,                     // санузел с ванной по глубине
  bmT: 200,                         // стена между санузлами — инсталляционная: два каркаса ПС 50, внутри стояк Ø110
  bath2W: 1850,                     // санузел при спальне по ширине
  wardrobe: 1870                    // гардероб по ширине
};
function fbsStrips(W, H) {
  const o = FBS.outer;
  return [
    { x0: 0, x1: W, y0: 0, y1: o }, { x0: 0, x1: W, y0: H - o, y1: H },
    { x0: 0, x1: o, y0: o, y1: H - o }, { x0: W - o, x1: W, y0: o, y1: H - o },
    { x0: FBS.cross.x0, x1: FBS.cross.x1, y0: o, y1: H - o, id: 'cross' },
    { x0: FBS.cross.x1, x1: W - o, y0: FBS.long.y0, y1: FBS.long.y1, id: 'long' }
  ];
}

/* Разметка: цепочки размеров для проёмов и для точек каждой сети, привязки для таблицы.
   Точка на стене привязывается к ближнему углу этой стены, точка на полу или потолке — к двум ближним стенам. */
const DIRN = { N: 'северная', S: 'южная', W: 'западная', E: 'восточная' };
const DIRF = { N: 'северной', S: 'южной', W: 'западной', E: 'восточной' };
const DIRM = { N: 'северный', S: 'южный', W: 'западный', E: 'восточный' };
function roomEdges(rooms, walls) {
  const edges = [];
  for (const r of rooms) {
    const p = r.poly, mine = [];
    for (let i = 0; i < p.length; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
      const horiz = Math.abs(y1 - y2) < 0.5;
      const a = horiz ? Math.min(x1, x2) : Math.min(y1, y2), b = horiz ? Math.max(x1, x2) : Math.max(y1, y2), fixed = horiz ? y1 : x1;
      const mid = (a + b) / 2;
      const inSign = horiz ? (inPoly(p, mid, fixed + 4) ? 1 : -1) : (inPoly(p, fixed + 4, mid) ? 1 : -1);
      const dir = horiz ? (inSign > 0 ? 'N' : 'S') : (inSign > 0 ? 'W' : 'E');
      const q = fixed - inSign * 3;
      const wall = walls.find(w => (horiz ? q > w.y0 && q < w.y1 && mid > w.x0 && mid < w.x1 : q > w.x0 && q < w.x1 && mid > w.y0 && mid < w.y1));
      mine.push({ room: r.id, i, horiz, a, b, fixed, inSign, dir, len: b - a, wall });
    }
    // имя стены: сторона света; у вентблока — «вентблок», у второй стены той же стороны — «выступ»
    for (const e of mine) {
      const same = mine.filter(q => q.dir === e.dir && !(q.wall && q.wall.vent));
      e.tag = e.wall && e.wall.vent ? 'вентблок' : same.length > 1 && e.len < Math.max(...same.map(q => q.len)) ? 'выступ' : '';
      e.name = DIRN[e.dir] + ' стена' + (e.tag ? ` (${e.tag})` : '');
      // концы: a — западный или северный угол, b — восточный или южный
      e.endA = e.horiz ? 'западного' : 'северного'; e.endB = e.horiz ? 'восточного' : 'южного';
    }
    edges.push(...mine);
  }
  return edges;
}
function markFbs(S) {
  const { rooms, walls, W, H, sys, utils, furniture } = S;
  const edges = roomEdges(rooms, walls);
  const area = id => (rooms.find(r => r.id === id) || { area: 0 }).area;
  // ---- проёмы: каждый образмерен один раз — на более длинной стороне (в холле, а не в спальне) ----
  const opChains = [], opList = [];
  const chainOn = (stops, line, horiz, kind, extra) => {
    const s = [...new Set(stops.map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q);
    for (let i = 0; i + 1 < s.length; i++) {
      if (s[i + 1] - s[i] < 1) continue;
      const a = horiz ? [s[i], line] : [line, s[i]], b = horiz ? [s[i + 1], line] : [line, s[i + 1]];
      opChains.push(Object.assign({ a, b, len: s[i + 1] - s[i], kind }, extra || {}));
    }
  };
  // наружные стены: от углов дома, снаружи на 250 мм
  const OUT = 250;
  for (const w of walls.filter(q => q.outer)) {
    const ops = w.openings;
    if (!ops.length) continue;
    const horiz = w.dir === 'x', L = horiz ? W : H;
    const line = w.id === 'N' ? -OUT : w.id === 'S' ? H + OUT : w.id === 'W' ? -OUT : W + OUT;
    chainOn([0, L, ...ops.flatMap(o => [o.a, o.b])], line, horiz, 'facade', { wall: w.id });
    for (const o of ops) {
      const corner = { N: ['северо-западного', o.a], S: ['юго-западного', o.a], W: ['северо-западного', o.a], E: ['северо-восточного', o.a] }[w.id];
      opList.push({ id: o.id, kind: o.kind, w: o.b - o.a, sill: o.sill, top: o.top, where: `наружная ${DIRN[w.id]} стена`,
        ref: `от ${corner[0]} угла дома (снаружи)`, d: corner[1], a: o.a, b: o.b, wall: w.id });
    }
  }
  // внутренние: на стороне той комнаты, где ребро длиннее; цепочка в 120 мм от стены
  const IN = 120;
  const assigned = new Map();
  for (const w of walls.filter(q => !q.outer && !q.vent)) for (const o of w.openings) {
    const m = (o.a + o.b) / 2;
    const cand = edges.filter(e => e.wall === w && m > e.a && m < e.b);
    if (!cand.length) continue;
    const best = cand.sort((p, q) => q.len - p.len || area(q.room) - area(p.room))[0];
    if (!assigned.has(best)) assigned.set(best, []);
    assigned.get(best).push(o);
  }
  for (const [e, ops] of assigned) {
    chainOn([e.a, e.b, ...ops.flatMap(o => [o.a, o.b])], e.fixed + e.inSign * IN, e.horiz, 'inner', { room: e.room });
    for (const o of ops) {
      const dA = o.a - e.a, dB = e.b - o.b, other = rooms.find(r => r.id !== e.room && inPoly(r.poly,
        e.horiz ? (o.a + o.b) / 2 : e.fixed - e.inSign * ((e.wall.x1 - e.wall.x0) + 60), e.horiz ? e.fixed - e.inSign * ((e.wall.y1 - e.wall.y0) + 60) : (o.a + o.b) / 2));
      const rn = rooms.find(r => r.id === e.room).name;
      opList.push({ id: o.id, kind: o.kind, w: o.b - o.a, sill: o.sill, top: o.top,
        where: `${e.wall.bearing ? 'несущая стена' : 'перегородка'}: ${rn.toLowerCase()} — ${other ? other.name.toLowerCase() : '?'}`,
        ref: `от ${dA <= dB ? e.endA : e.endB} угла (${rn.toLowerCase()}, ${e.name})`, d: dA <= dB ? dA : dB, room: e.room });
    }
  }
  // ---- точки сетей ----
  const pts = { e: [], u: [], v: [], h: [], w: [], k: [] };
  const P = (net, o) => pts[net].push(o);
  const VNAME = { out: 'Вытяжная решётка', hood: 'Зонт над плитой', stoveAir: 'Воздух к печи Ø100', unit: 'Рекуператор', gIn: 'Забор воздуха во фронтоне', gOut: 'Выброс во фронтон',
    sup: 'Приточный диффузор', supW: 'Приточная решётка', ext: 'Вытяжной клапан', extW: 'Вытяжная решётка к рекуператору' };
  for (const d of sys.elec.devices) P('e', { k: d.k, x: d.x, y: d.y, face: d.face, h: d.h, room: d.room, note: d.note, g: d.g });
  for (const d of sys.smart.devices) P('u', { k: d.k, x: d.x, y: d.y, face: d.face && d.face.length === 1 ? d.face : null, h: null, room: d.room, note: d.note, corner: d.face && d.face.length === 2 });
  for (const p of sys.vent.points) {
    if (p.kind === 'gIn' || p.kind === 'gOut') continue;                // решётки во фронтоне — на фасаде, не в комнатах
    // у приточных точек направление — куда идёт воздух (от стены в комнату), у вытяжных — в стену
    const f = p.dir ? (p.kind === 'out' || p.kind === 'extW' ? [-p.dir[0], -p.dir[1]] : p.dir) : null;
    const face = f ? (f[1] > 0 ? 'S' : f[1] < 0 ? 'N' : f[0] > 0 ? 'E' : 'W') : null;
    P('v', { k: p.kind, x: p.x, y: p.y, face: ['out', 'stoveAir', 'supW', 'extW', 'gIn', 'gOut'].includes(p.kind) ? face : null, room: p.room, note: VNAME[p.kind] + (p.q ? ` ${Math.round(p.q)} м³/ч` : '') });
  }
  const ht = sys.heat;
  const wallPt = (x, y, face, room, note, h) => P('h', { k: 'box', x, y, face, room, note, h });
  const um = ht.ufh.man, ek = ht.ek, st = ht.stove.f;
  wallPt(um.x0, um.y0, 'S', 'boiler', 'шкаф коллектора тёплого пола — край, низ на 250', 250);
  wallPt(um.x1, um.y0, 'S', 'boiler', 'шкаф коллектора тёплого пола — край', 250);
  wallPt(ek.x0, ek.y0, 'S', 'boiler', 'электрокотёл — край, низ на 1 000', 1000);
  wallPt(ek.x1, ek.y0, 'S', 'boiler', 'электрокотёл — край', 1000);
  for (const v of ht.convs) {
    const y = v.face === 'S' ? v.y0 - 20 : v.y1 + 20;
    wallPt(v.x0, y, v.face, v.room, `конвектор ${v.id} ${v.w} Вт — край, низ на 150`, 150);
    wallPt(v.x1, y, v.face, v.room, `конвектор ${v.id} — край`, 150);
  }
  for (const t of ht.towels) {
    if (t.face === 'W') { wallPt(t.x1 + 20, t.y0, 'W', t.room, `полотенцесушитель ${t.id} ${t.w} Вт — край, низ на 200`, 200); wallPt(t.x1 + 20, t.y1, 'W', t.room, `полотенцесушитель ${t.id} — край`, 200); }
    else { wallPt(t.x0, t.y1 + 20, 'N', t.room, `полотенцесушитель ${t.id} ${t.w} Вт — край, низ на 200`, 200); wallPt(t.x1, t.y1 + 20, 'N', t.room, `полотенцесушитель ${t.id} — край`, 200); }
  }
  wallPt(st.x0, st.y0 - STOVE.fromN, 'S', 'kitchen', `печь-камин — край, ${STOVE.fromN} мм от стены`, 0);
  wallPt(st.x1, st.y0 - STOVE.fromN, 'S', 'kitchen', 'печь-камин — край', 0);
  P('h', { k: 'chim', x: ht.stove.chim.x, y: ht.stove.chim.y, face: null, room: 'kitchen', note: `ось дымохода Ø${ht.stove.chim.d}/${ht.stove.chim.out} через потолок` });
  // где каждая труба петли проходит сквозь стену или проём — по ходу от коллектора к комнате
  const RN = { kitchen: 'кухня', room1: 'комната №1', room2: 'комната №2', room3: 'комната №3', bath1: 'санузел с ванной', bath2: 'санузел с душем', entry: 'прихожая' };
  // у общей петли санузлов змейка сама переходит из ванной в душевую сквозь перегородку — эту точку тоже размечаем
  for (const l of ht.ufh.loops) for (const [pts, kind] of [[l.supply, 'подача'], [l.ret.slice().reverse(), 'обратка'], ...(l.rooms.length > 1 ? [[l.rows, 'петля']] : [])]) {
    const dest = l.rooms.length > 1 ? (kind === 'петля' ? RN[l.rooms[1]] : 'санузлы') : RN[l.room];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const vert = Math.abs(x1 - x2) < 0.5, horiz = Math.abs(y1 - y2) < 0.5;
      if (!vert && !horiz) continue;
      for (const w of walls) {
        if (w.outer || w.vent) continue;
        if (vert && w.dir === 'x' && x1 > w.x0 && x1 < w.x1 && Math.min(y1, y2) < w.y0 + 1 && Math.max(y1, y2) > w.y1 - 1) {
          const down = y2 > y1, yf = down ? w.y1 : w.y0;
          const room = (rooms.find(r => inPoly(r.poly, x1, yf + (down ? 20 : -20))) || {}).id;
          if (room) P('h', { k: 'pipe', x: x1, y: yf, face: down ? 'S' : 'N', room, note: `${l.id} ${kind} → ${dest}` });
        }
        if (horiz && w.dir === 'y' && y1 > w.y0 && y1 < w.y1 && Math.min(x1, x2) < w.x0 + 1 && Math.max(x1, x2) > w.x1 - 1) {
          const right = x2 > x1, xf = right ? w.x1 : w.x0;
          const room = (rooms.find(r => inPoly(r.poly, xf + (right ? 20 : -20), y1)) || {}).id;
          if (room) P('h', { k: 'pipe', x: xf, y: y1, face: right ? 'E' : 'W', room, note: `${l.id} ${kind} → ${dest}` });
        }
      }
    }
  }
  for (const st2 of utils.stubs) P(st2.net, { k: 'stub', x: st2.x, y: st2.y, face: null, room: st2.room, note: `${st2.name}${st2.net === 'k' ? ' Ø' + st2.tag : ' ' + st2.tag}` });
  // ---- привязки и цепочки ----
  const binds = [], dims = { e: [], u: [], v: [], h: [], w: [], k: [] };
  const OPP = { S: 'N', N: 'S', E: 'W', W: 'E' };
  for (const net of Object.keys(pts)) {
    const groups = new Map(), facade = { N: [], S: [], E: [], W: [] };
    for (const p of pts[net]) {
      if (p.room === 'out' || p.room === null) {
        if (p.face && facade[OPP[p.face]] && !p.corner) {
          // точка на фасаде: стена с той стороны, куда точка не смотрит... наружу смотрит face
          const wdir = p.face;                       // на северном фасаде точка смотрит на север
          facade[wdir].push(p);
          const along = wdir === 'N' || wdir === 'S' ? p.x : p.y, L = wdir === 'N' || wdir === 'S' ? W : H;
          const ends = { N: ['северо-западного', 'северо-восточного'], S: ['юго-западного', 'юго-восточного'], W: ['северо-западного', 'юго-западного'], E: ['северо-восточного', 'юго-восточного'] }[wdir];
          binds.push(Object.assign({ net, wall: `${DIRM[wdir]} фасад`, ref: `от ${along <= L - along ? ends[0] : ends[1]} угла дома`, d: Math.min(along, L - along) }, p));
        } else binds.push(Object.assign({ net, wall: p.corner ? 'угол дома, под карнизом' : '—', ref: '', d: null }, p));
        continue;
      }
      if (p.face) {
        const dir = OPP[p.face];
        const cand = edges.filter(e => e.room === p.room && e.dir === dir && Math.abs((e.horiz ? p.y : p.x) - e.fixed) <= 80 &&
          (e.horiz ? p.x : p.y) >= e.a - 5 && (e.horiz ? p.x : p.y) <= e.b + 5)
          .sort((q1, q2) => Math.abs((q1.horiz ? p.y : p.x) - q1.fixed) - Math.abs((q2.horiz ? p.y : p.x) - q2.fixed));
        const e = cand[0];
        if (e) {
          const along = e.horiz ? p.x : p.y, dA = along - e.a, dB = e.b - along;
          if (!groups.has(e)) groups.set(e, []);
          groups.get(e).push(along);
          binds.push(Object.assign({ net, wall: e.name, ref: `от ${dA <= dB ? e.endA : e.endB} угла`, d: Math.max(0, dA <= dB ? dA : dB) }, p));
          continue;
        }
      }
      // пол или потолок: до ближней стены по x и по y
      let bx = null, by = null;
      for (const e of edges.filter(q => q.room === p.room)) {
        if (!e.horiz && p.y > e.a && p.y < e.b) { const d = Math.abs(p.x - e.fixed); if (!bx || d < bx.d) bx = { e, d }; }
        if (e.horiz && p.x > e.a && p.x < e.b) { const d = Math.abs(p.y - e.fixed); if (!by || d < by.d) by = { e, d }; }
      }
      if (bx && bx.d > 1) dims[net].push({ a: [bx.e.fixed, p.y], b: [p.x, p.y], len: bx.d, pt: true });
      if (by && by.d > 1) dims[net].push({ a: [p.x, by.e.fixed], b: [p.x, p.y], len: by.d, pt: true });
      binds.push(Object.assign({ net, wall: 'пол / потолок', ref: [bx ? `${fmtR(bx.d)} от ${DIRF[bx.e.dir]} стены` : '', by ? `${fmtR(by.d)} от ${DIRF[by.e.dir]} стены` : ''].filter(Boolean).join(', '), d: null }, p));
    }
    // цепочки по стенам: от угла до угла через все точки, в 150 мм от стены
    for (const [e, list] of groups) {
      const s = [...new Set([e.a, e.b, ...list].map(v => Math.round(v)))].sort((p1, p2) => p1 - p2);
      const line = e.fixed + e.inSign * 150;
      for (let i = 0; i + 1 < s.length; i++) if (s[i + 1] - s[i] >= 1)
        dims[net].push({ a: e.horiz ? [s[i], line] : [line, s[i]], b: e.horiz ? [s[i + 1], line] : [line, s[i + 1]], len: s[i + 1] - s[i] });
    }
    for (const wdir of Object.keys(facade)) {
      const list = facade[wdir];
      if (!list.length) continue;
      const horiz = wdir === 'N' || wdir === 'S', L = horiz ? W : H;
      const s = [...new Set([0, L, ...list.map(p => Math.round(horiz ? p.x : p.y))])].sort((p1, p2) => p1 - p2);
      const line = wdir === 'N' ? -150 : wdir === 'S' ? H + 150 : wdir === 'W' ? -150 : W + 150;
      for (let i = 0; i + 1 < s.length; i++) if (s[i + 1] - s[i] >= 1)
        dims[net].push({ a: horiz ? [s[i], line] : [line, s[i]], b: horiz ? [s[i + 1], line] : [line, s[i + 1]], len: s[i + 1] - s[i] });
    }
  }
  return { opChains, opList, binds, dims, edges };
}
function fmtR(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

function buildFbs(T, W, H) {
  const F = makeFrame(W, H, T), f = F.f;
  // перегородки — ГКЛ 125 (каркас 75 и по два листа 12,5 с каждой стороны). Размеры, которые заданы обмером (коридор,
  // прихожая, комната №1, санузлы, гардероб), остаются; на толщину перегородки меньше — соседнее помещение
  const hb = FBS.bearing / 2, t = GKL.t;
  const XWc = (FBS.cross.x0 + FBS.cross.x1) / 2, LWc = (FBS.long.y0 + FBS.long.y1) / 2;
  const XWm = XWc - hb, XWp = XWc + hb, LWm = LWc - hb, LWp = LWc + hb;
  const Lp = T, Rm = W - T, Tp = T, Bo = H - T;
  // спальни: стена отодвинута от коридора, перегородка с нишами по центру — комнаты одинаковые
  const Bp = LWm - FBS.hall, Bm = Bp - t;
  const Jc = (Tp + Bm) / 2, Jm = Jc - t / 2, Jp = Jc + t / 2;
  const niche = 603;
  const c3 = (Rm - (niche + t / 2) + XWp + t / 2) / 2;            // ось нижней части перегородки
  const P3m = c3 - t / 2, P3p = c3 + t / 2, P1m = c3 + niche - t / 2, P1p = c3 + niche + t / 2;
  const WLp = Rm - FBS.wardrobe, WLm = WLp - t;
  // южная половина: прихожая, санузлы, комната №1
  const BATHm = XWp + FBS.entry, BATHp = BATHm + t;
  const RLp = Rm - FBS.room1, RLm = RLp - t;                       // стена санузлов и комнаты №1
  const BMm = LWp + FBS.bath1D, BMp = BMm + FBS.bmT;      // стена санузлов толще — в ней стояк
  const W2p = RLm - FBS.bath2W, W2m = W2p - t;                     // западная стена санузла при спальне
  // привязки — в целых миллиметрах, чтобы цепочки размеров сходились до миллиметра
  const BTc = (f('BT-') + f('BT+')) / 2, BTm = Math.round(BTc - t / 2), BTp = BTm + t, VB = Math.round(f('VB')), VBB = Math.round(f('VBB'));
  const R = (id, x0, x1, y0, y1, dir, extra = {}) => Object.assign({ id, dir, x0, x1, y0, y1, openings: [], outer: false, vent: false, bearing: false }, extra);
  const walls = [
    R('N', 0, W, 0, Tp, 'x', { outer: true }), R('S', 0, W, Bo, H, 'x', { outer: true }),
    R('W', 0, Lp, Tp, Bo, 'y', { outer: true }), R('E', Rm, W, Tp, Bo, 'y', { outer: true }),
    R('XW', XWm, XWp, Tp, Bo, 'y', { bearing: true }),
    R('LW', XWp, Rm, LWm, LWp, 'x', { bearing: true }),
    R('Bw', XWp, Rm, Bm, Bp, 'x'),
    R('P1up', P1m, P1p, Tp, Jp, 'y'), R('J', P3m, P1p, Jm, Jp, 'x'), R('P3', P3m, P3p, Jm, Bm, 'y'),
    R('WL', WLm, WLp, Bp, LWm, 'y'),
    R('BATH', BATHm, BATHp, LWp, BMp, 'y'), R('BM', BATHm, RLm, BMm, BMp, 'x'),
    R('W2', W2m, W2p, BMp, Bo, 'y'), R('P1low', RLm, RLp, LWp, Bo, 'y'),
    R('BT', Lp, XWm, BTm, BTp, 'x'),
    R('VENT', Lp, VB, BTp, VBB, 'x', { vent: true })
  ];
  for (const w of walls) if (!w.outer && !w.bearing && !w.vent) w.gkl = true;
  const byId = Object.fromEntries(walls.map(w => [w.id, w]));
  const op = (wall, id, a, b, kind, sill = 0, top = 2100) => byId[wall].openings.push({ id, a, b, sill, top, kind });
  const at = (c, w) => { const a = Math.round(c - w / 2); return [a, a + w]; };
  const win = id => OPENINGS.find(o => o.id === id);
  const entryC = (XWp + BATHm) / 2;
  const centers = { 'ОК-05': (XWp + P3m) / 2, 'ОК-04': (P1p + Rm) / 2, 'ОК-03': (RLp + Rm) / 2, 'ОК-02': (W2p + RLm) / 2 };
  for (const o of OPENINGS) {
    if (!['N', 'S', 'W'].includes(o.wall) || o.id === 'Д-1') continue;
    const c = centers[o.id] ?? (o.wall === 'W' ? F.my(o.c) : F.mx(o.c));
    op(o.wall, o.id, ...at(c, o.w), o.kind, o.sill, o.top);
  }
  op('S', 'Д-1', ...at(entryC, 1050), 'door');
  op('XW', 'проём кухня — холл', Bp, LWm, 'pass');            // края — по граням примыкающих стен: без доборов по 45 мм
  op('XW', 'Д-2', ...at(Bo - 1250, 800), 'door');
  op('LW', 'проём прихожая — холл', XWp + 175, BATHm - 220, 'pass');
  op('LW', 'Д-5', ...at(BATHp + 990, 800), 'door');
  // 550 от стены комнаты №1: при стене 300 дверь на том же месте, что была при 400, — простенок к гардеробу остаётся
  // под тройную балку стойки чердака (иначе стойка встаёт над перемычкой)
  op('LW', 'Д-6', ...at(RLp + 550, 900), 'door');
  op('LW', 'проём', ...at((WLp + Rm) / 2, 800), 'door');
  op('Bw', 'Д-3', ...at(P3m - 750, 900), 'door');
  op('Bw', 'Д-4', ...at(P1p + 650, 900), 'door');
  op('P1low', 'Д-7', ...at(Bo - 650, 800), 'door');
  // окна — по рядам кладки наружных стен (блок 300 + шов 2, первый ряд — на растворе 20 мм над поясом): перемычка кончается
  // на шве ряда, низ окна — на шве, если до него не больше 80 мм. Так проём один и тот же в модели, порядовке и ведомости окон
  {
    const rows = msRows(-ROOF.floor, ROOF.masonry - ROOF.floor), seams = rows.map(r => r.zt), tops = rows.filter(r => !r.cut).map(r => r.zt - MS.lintH);
    const near = (arr, v) => arr.reduce((m, q) => (Math.abs(q - v) < Math.abs(m - v) ? q : m), arr[0]);
    for (const w of walls) if (w.outer) for (const o of w.openings) if (o.kind === 'win') {
      o.plan = { sill: o.sill, top: o.top };
      o.top = near(tops, o.top);
      const sv = near(seams, o.sill);
      if (Math.abs(sv - o.sill) <= MS.snapSill) o.sill = sv;
    }
  }
  const room = (id, name, label, floor, poly) => {
    const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]);
    return { id, name, label, floor, poly, extra: null, area: polyArea(poly) / 1e6, centroid: polyCentroid(poly),
      box: [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], extraBox: null };
  };
  const rooms = [
    room('kitchen', 'Кухня-гостиная', 29.84, 'stone', [[Lp, Tp], [XWm, Tp], [XWm, BTm], [Lp, BTm]]),
    room('room1', 'Комната №1', 12.40, 'wood', [[RLp, LWp], [Rm, LWp], [Rm, Bo], [RLp, Bo]]),
    room('room2', 'Комната №2', 11.07, 'wood', [[XWp, Tp], [P1m, Tp], [P1m, Jm], [P3m, Jm], [P3m, Bm], [XWp, Bm]]),
    room('room3', 'Комната №3', 12.89, 'wood', [[P1p, Tp], [Rm, Tp], [Rm, Bm], [P3p, Bm], [P3p, Jp], [P1p, Jp]]),
    room('hall', 'Холл', 4.85, 'stone', [[XWp, Bp], [WLm, Bp], [WLm, LWm], [XWp, LWm]]),
    room('entry', 'Прихожая', 5.43, 'stone', [[XWp, LWp], [BATHm, LWp], [BATHm, BMp], [W2m, BMp], [W2m, Bo], [XWp, Bo]]),
    room('wardrobe', 'Гардероб', 3.36, 'stone', [[WLp, Bp], [Rm, Bp], [Rm, LWm], [WLp, LWm]]),
    room('bath1', 'С/У (ванна)', 4.39, 'tile', [[BATHp, LWp], [RLm, LWp], [RLm, BMm], [BATHp, BMm]]),
    room('bath2', 'С/У (душ)', 4.21, 'tile', [[W2p, BMp], [RLm, BMp], [RLm, Bo], [W2p, Bo]]),
    room('boiler', 'Котельная', 6.22, 'tech', [[Lp, VBB], [VB, VBB], [VB, BTp], [XWm, BTp], [XWm, Bo], [Lp, Bo]])
  ];
  // у прихожей подпись в основной части, а не в центре буквы «Г»
  rooms.find(r => r.id === 'entry').centroid = [entryC, (LWp + Bo) / 2];
  const dims = [];
  for (const r of rooms) dims.push(...roomDims(r, walls));
  const porch = { x0: entryC - PORCH.w / 2, x1: entryC + PORCH.w / 2, y0: H, y1: H + PORCH.d, area: PORCH.w * PORCH.d / 1e6 };
  // ---------- мебель и сети ----------
  const w7 = byId.W.openings.find(o => o.id === 'ОК-07'), ok7 = (w7.a + w7.b) / 2;
  const d2 = byId.XW.openings.find(o => o.id === 'Д-2'), ok1 = byId.S.openings.find(o => o.id === 'ОК-01');
  const cc = { Lp, Rm, Tp, Bo, XWm, XWp, LWm, LWp, Bm, Bp, P3m, P3p, P1m, P1p, Jm, Jp, WLm, WLp,
    BATHm, BATHp, RLm, RLp, BMm, BMp, W2m, W2p, BTm, BTp, VB, VBB, sinkY: ok7, d2b: d2.b, ok1: [ok1.a, ok1.b],
    water: { x: UTIL.waterX, y: Bo - UTIL.waterFromS } };
  const furniture = furnishFbs(cc);
  const by = (t, k = 0) => furniture.filter(f => f.t === t)[k];
  const cx = f => (f.x0 + f.x1) / 2, cy = f => (f.y0 + f.y1) / 2;
  const t1 = by('toilet', 0), t2 = by('toilet', 1), tub = by('tub'), v1 = by('vanity', 0), v2 = by('vanity', 1);
  const sh = by('shower'), hbn = by('handbasin'), wm = by('washer'), dm = by('dryer'), mf = by('manifold'), mb = furniture.find(f => f.key === 'bath');
  const sifX = wm.x1 + 80;              // общий сифон стиральной и сушильной — в стене справа от колонны
  // стояк — внутри стены между санузлами (200 мм), 180 мм от стены комнаты №1: за обоими унитазами;
  // трап котельной — на открытом полу перед стиральной машиной, южнее магистралей отопления
  const faces = { Bo, boilerE: XWm, BTp, BTm, BMp, P1m: RLm, Lp, VB, ok7, panelY: Bo - 450, panelRef: 'S', yk: BTm - 300,
    riserX: RLm - 180, drain: { x: cx(wm), y: wm.y1 + 400 }, kJoin: sifX };
  const utils = buildUtils(W, H, faces);
  const yk = faces.yk, RS = utils.riser;
  // канализация: отводы от приборов под полом к лежаку, стояку и выпуску
  const K = (d, pts) => utils.lines.push({ net: 'k', d, pts, branch: true });
  K(50, [[sifX, BTp + 80], [sifX, yk]]);
  K(50, [[cx(hbn), BTp + 80], [cx(hbn), yk]]);
  K(110, [[cx(t1), BMm - 150], [RS.x, BMm - 150]]);
  K(50, [[tub.x1 - 120, cy(tub)], [tub.x1 - 120, yk]]);
  K(50, [[v1.x0 + WATER.sinkK, cy(v1)], [v1.x0 + WATER.sinkK, yk]]);   // слив — перед коллектором санузлов
  K(110, [[cx(t2), BMp + 150], [RS.x, BMp + 150]]);
  K(50, [[cx(sh), cy(sh)], [RS.x, cy(sh)]]);
  K(50, [[v2.x0 + 80, cy(v2)], [RS.x, cy(v2)]]);
  // вода — два коллектора, у каждого прибора свой кран на коллекторе. В котельной, у ввода: мойка, стиральная, рукомойник
  // и магистраль в санузлы — холодная и горячая PEX 25 через поперечную ленту (гильза В2). Второй коллектор — на стене за
  // тумбой раковины в санузле с ванной: от него своей трубой каждый прибор обоих санузлов, раковина — прямо от коллектора.
  // Линия на схеме — трасса; pipes — все трубы по ней, каждая в своей гофре: холодная и горячая — отдельные трубы
  const PW = (man, room, fx, k, d = 20) => ({ man, room, fx, k, d });
  const both = (man, room, fx) => [PW(man, room, fx, 'c'), PW(man, room, fx, 'h')];
  const pKit = both('boiler', 'kitchen', 'Мойка'), pWm = [PW('boiler', 'boiler', 'Стиральная', 'c')], pHb = both('boiler', 'boiler', 'Рукомойник');
  const pMain = [PW('boiler', 'bath1', 'Коллектор санузлов', 'c', 25), PW('boiler', 'bath1', 'Коллектор санузлов', 'h', 25)];
  const pTub = both('bath', 'bath1', 'Ванна'), pT1 = [PW('bath', 'bath1', 'Унитаз', 'c')], pSh = both('bath', 'bath2', 'Душ'), pV2 = both('bath', 'bath2', 'Раковина'), pT2 = [PW('bath', 'bath2', 'Унитаз', 'c')];
  // раковина санузла с ванной — прямо от коллектора внутри тумбы, без трассы в полу
  utils.wMans = { boiler: { at: [mf.x1 + 50, cy(mf)], f: mf }, bath: { at: [mb.x0 + 40, cy(mb)], f: mb, direct: both('bath', 'bath1', 'Раковина') } };
  const Wl = (pts, pipes, ex) => utils.lines.push(Object.assign({ net: 'w', d: Math.max(...pipes.map(p => p.d)), pts, dist: true, pipes, n: pipes.length }, ex || {}));
  const M = [mf.x1 + 50, cy(mf)], xR = VB + 30, yT = BMp + 40, yKw = BTm - 130;
  const Mb = [mb.x0 + 40, cy(mb)], xE = BATHm - 40, yB = BMm - 40, xB2 = W2p + 40;
  const sinkW = [Lp + 400, ok7 - 150], t2w = [cx(t2) - 150, yT], t1w = [cx(t1) - 150, yB], tubW = [tub.x1 - 300, yB], shW = [W2p + 300, yT];
  // от коллектора котельной
  Wl([M, [xR, M[1]], [xR, yT]], [...pKit, ...pWm, ...pHb, ...pMain]);                 // мимо вентблока
  Wl([[xR, yT], [xR, yKw], [sinkW[0], yKw], sinkW], pKit);                              // на кухню, под шкафами к мойке
  Wl([[xR, yT], [wm.x1 + 160, yT]], [...pWm, ...pHb, ...pMain]);                        // вдоль стены кухни
  Wl([[wm.x1 + 160, yT], [cx(hbn), yT]], [...pHb, ...pMain]);
  Wl([[cx(hbn), yT], [xE, yT], [xE, Mb[1]], Mb], pMain, { main: true });               // магистраль: В2, по прихожей вдоль санузла
  // от коллектора санузлов: вдоль перегородки под ванной, в санузел при спальне — под перегородкой, в стяжке
  const pB = [...pTub, ...pT1, ...pSh, ...pV2, ...pT2];
  Wl([Mb, [Mb[0], yB], [xB2, yB]], pB);
  Wl([[xB2, yB], tubW], [...pTub, ...pT1]);
  Wl([tubW, t1w], pT1);
  Wl([[xB2, yB], [xB2, yT]], [...pSh, ...pV2, ...pT2]);
  Wl([[xB2, yT], [xB2, cy(v2)]], pV2);                                                  // раковина при спальне
  Wl([[xB2, yT], shW], [...pSh, ...pT2]);
  Wl([shW, t2w], pT2);
  // выводы под приборы
  const stubs = [];
  const S = (net, x, y, room, name, tag) => stubs.push({ net, x, y, room, name, tag });
  S('k', utils.sink.x, utils.sink.y, 'kitchen', 'Мойка', 50);
  S('k', sifX, BTp + 80, 'boiler', 'Стиральная и сушильная', 50);
  S('k', cx(hbn), BTp + 80, 'boiler', 'Рукомойник', 50);
  S('k', utils.drain.x, utils.drain.y, 'boiler', 'Трап', 50);
  S('k', v1.x0 + WATER.sinkK, cy(v1), 'bath1', 'Раковина', 50);
  S('k', tub.x1 - 120, cy(tub), 'bath1', 'Ванна', 50);
  S('k', cx(t1), BMm - 150, 'bath1', 'Унитаз', 110);
  S('k', cx(sh), cy(sh), 'bath2', 'Душ', 50);
  S('k', v2.x0 + 80, cy(v2), 'bath2', 'Раковина', 50);
  S('k', cx(t2), BMp + 150, 'bath2', 'Унитаз', 110);
  S('k', RS.x, RS.y, 'bath2', 'Стояк', 110);
  S('w', sinkW[0], sinkW[1], 'kitchen', 'Мойка', 'Х+Г');
  S('w', wm.x1 + 160, yT, 'boiler', 'Стиральная', 'Х');
  S('w', cx(hbn), yT, 'boiler', 'Рукомойник', 'Х+Г');
  S('w', BATHp + 40, cy(v1), 'bath1', 'Раковина', 'Х+Г');
  S('w', tubW[0], tubW[1], 'bath1', 'Ванна', 'Х+Г');
  S('w', t1w[0], t1w[1], 'bath1', 'Унитаз', 'Х');
  S('w', W2p + 300, yT, 'bath2', 'Душ', 'Х+Г');
  S('w', W2p + 40, cy(v2), 'bath2', 'Раковина', 'Х+Г');
  S('w', t2w[0], t2w[1], 'bath2', 'Унитаз', 'Х');
  // уклоны и глубины: самый дальний вывод (мойка) — низ трубы на 0,35 м ниже чистого пола
  const lv = sewerLevels(utils.lines, SEWER.minCover);
  for (const st of stubs) if (st.net === 'k') st.level = lv.levelAt([st.x, st.y]);
  // отопление, вентиляция, электрика, участок, смета и все проходы через ленты ФБС
  const crossX = (FBS.cross.x0 + FBS.cross.x1) / 2;
  const sys = systemsFbs({ c: cc, W, H, T, walls, rooms, furniture, utils, stubs, lv, byId, crossX, yk, yT, xj: faces.kJoin });
  Object.assign(utils, { stubs, sleeves: sys.sleeves, exitLevel: lv.E, fbsDims: fbsAnchors(stubs, rooms, W, H) });
  // ред. 84: сброс предохранительных клапанов — котла (воронка на вентблоке правее котла) и водонагревателя (воронка на западной
  // стене у его группы) — трубой ПП 32 в стяжке с уклоном к боковому входу трапа котельной
  { const ekF = by('ek'), dk = furniture.find(f => f.t === 'dhwkit'), tr = utils.drain;
    if (ekF && dk && tr) {
      const fx = ekF.x1 + 30, a = [fx, ekF.y0 + 65], b = [dk.x0 + 140, dk.y0 + 90];   // ред. 89: воронки — под трубками сброса по модели обвязки (boilerPipes)
      const runs = [[a, [fx, tr.y], [tr.x - 60, tr.y]], [b, [fx, b[1]]]];
      utils.relief = { d: 32, runs, funnels: [{ x: a[0], y: a[1], z: 550, of: 'котла' }, { x: b[0], y: b[1], z: 550, of: 'водонагревателя' }],
        len: sum(runs.map(r => r.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0))) };
    } }
  // ред. 84: на лицевой грани вентблока в 3D — разметка каналов: трубы Ø125 и по 50 мм с боков не сверлить
  { const vb = sys.vent && sys.vent.block;
    if (vb) furniture.push({ t: 'vbmark', cat: 's', x0: vb.x0, x1: vb.x1, y0: vb.y1, y1: vb.y1 + 4, face: 'S', info: 'vbmark',
      ch: Object.entries(vb.x).map(([k, x]) => ({ k, x, off: x - (vb.x0 + vb.x1) / 2 })), d: 125, keep: 50 }); }
  const mark = markFbs({ rooms, walls, W, H, sys, utils, furniture });
  const src = makeFrame(W, H, T);
  const info = {
    crossShift: XWc - src.mx(LINES.A[1]), longShift: src.my(LINES.WC[1]) - LWc,
    hall: FBS.hall, bearing: FBS.bearing, bedD: Bm - Tp, bedW: P3m - XWp, niche, nicheD: Jm - Tp,
    bathShift: RLm - src.f('P1-'), bath2W: RLm - W2p, alcove: [W2m - BATHm, Bo - BMp],
    wardrobeCut: (Rm - src.f('WL+')) - FBS.wardrobe, entryW: FBS.entry
  };
  return { variant: 'fbs', pur: PUR.mode, vkey: VKEY(), F, W, H, T, walls, rooms, dims, porch, utils, furniture, sys, mark,
    strips: fbsStrips(W, H), info, inner: [W - 2 * T, H - 2 * T] };
}

/* Мебель, сантехника и техника. Каждая вещь — прямоугольник на плане (мм), сторона, куда смотрит
   её лицевая часть (S — на юг, N, E, W), и слой: f — мебель, s — сантехника и техника.
   Всё привязано к граням стен, поэтому расстановка не ломается при другой толщине стены. */
function furnishFbs(c) {
  const out = [];
  const add = (t, cat, x0, x1, y0, y1, face, ex) => out.push(Object.assign({ t, cat, x0, x1, y0, y1, face }, ex || {}));
  const D = 600;

  // кухня угловая: вдоль западной стены (мойка под окном ОК-07) и вдоль стены котельной;
  // холодильник в углу у несущей стены, шкафы и столешница идут до него
  const kS = c.sinkY, yDw = kS - 1000;
  add('base', 'f', c.Lp, c.Lp + D, yDw, c.BTm, 'E');
  add('dw', 'f', c.Lp, c.Lp + D, yDw, yDw + 600, 'E');
  add('sink', 'f', c.Lp, c.Lp + D, kS - 400, kS + 400, 'E');
  const xS1 = c.XWm - 650, hobC = Math.round((c.Lp + D + xS1) / 2);
  add('fridge', 'f', xS1, c.XWm - 50, c.BTm - 650, c.BTm, 'N');
  add('base', 'f', c.Lp + D, xS1, c.BTm - D, c.BTm, 'N');
  add('hob', 'f', hobC - 300, hobC + 300, c.BTm - D, c.BTm, 'N');
  add('upper', 'f', c.Lp + D, hobC - 300, c.BTm - 350, c.BTm, 'N');
  add('upper', 'f', hobC + 300, xS1, c.BTm - 350, c.BTm, 'N');
  add('hood', 'f', hobC - 300, hobC + 300, c.BTm - 480, c.BTm, 'N');
  // обеденный стол 1 800 × 900 на шесть мест, за стульями до кухни 900 мм
  const tY1 = c.BTm - D - 900 - 450, tY0 = tY1 - 900, tX0 = c.Lp + D + 950, tX1 = tX0 + 1800, tC = (tX0 + tX1) / 2;
  add('table', 'f', tX0, tX1, tY0, tY1, 'S');
  for (const k of [-1, 0, 1]) {
    const x = tC + k * 600;
    add('chair', 'f', x - 225, x + 225, tY0 - 430, tY0 + 20, 'S');
    add('chair', 'f', x - 225, x + 225, tY1 - 20, tY1 + 430, 'N');
  }
  // гостиная: печь-камин у северной стены западнее окна, телевизор на западной стене не ближе 0,5 м от печи,
  // диван у несущей стены напротив телевизора, до стульев за столом — не меньше 150 мм
  const st = { x0: c.Lp + STOVE.fromW, x1: c.Lp + STOVE.fromW + STOVE.w, y0: c.Tp + STOVE.fromN, y1: c.Tp + STOVE.fromN + STOVE.d };
  add('stove', 's', st.x0, st.x1, st.y0, st.y1, 'S', { label: 'Печь-камин', top: STOVE.h / 1000 });
  const dxTV = st.x0 - (c.Lp + 420), tvTop = st.y1 + Math.ceil(Math.sqrt(Math.max(0, STOVE.clear ** 2 - dxTV ** 2)) / 10) * 10;
  const sY = tvTop + 600, chairTop = tY0 - 430, sofaL = Math.min(2000, Math.floor(2 * (chairTop - 150 - sY) / 10) * 10);
  add('sofa', 'f', c.XWm - 950, c.XWm, sY - sofaL / 2, sY + sofaL / 2, 'W');
  add('ctable', 'f', c.XWm - 1900, c.XWm - 1350, sY - 500, sY + 500, 'W');
  add('tvunit', 'f', c.Lp, c.Lp + 420, sY - 600, sY + 600, 'E');
  add('tv', 'f', c.Lp + 140, c.Lp + 300, sY - 580, sY + 580, 'E');

  // комната №1: кровать 1 800 × 2 000 изголовьем к восточной стене, тумбы, комод напротив
  const c1 = (c.LWp + c.Bo) / 2;
  add('bed', 'f', c.Rm - 2050, c.Rm, c1 - 900, c1 + 900, 'W');
  add('night', 'f', c.Rm - 400, c.Rm, c1 - 1400, c1 - 950, 'W');
  add('night', 'f', c.Rm - 400, c.Rm, c1 + 950, c1 + 1400, 'W');
  add('dresser', 'f', c.RLp, c.RLp + 450, c1 - 600, c1 + 600, 'E');
  // комната №2: кровать 1 600 × 2 000 у несущей стены, шкаф в нише
  const c2 = (c.Tp + c.Bm) / 2;
  add('bed', 'f', c.XWp, c.XWp + 2050, c2 - 800, c2 + 800, 'E');
  add('night', 'f', c.XWp, c.XWp + 400, c2 - 1300, c2 - 850, 'E');
  add('night', 'f', c.XWp, c.XWp + 400, c2 + 850, c2 + 1300, 'E');
  add('wardrobe', 'f', c.P3m, c.P1m, c.Tp, c.Jm, 'W');
  // комната №3: кровать у восточной стены, шкаф в нише у двери, письменный стол у перегородки
  add('bed', 'f', c.Rm - 2050, c.Rm, c2 - 800, c2 + 800, 'W');
  add('night', 'f', c.Rm - 400, c.Rm, c2 - 1300, c2 - 850, 'W');
  add('night', 'f', c.Rm - 400, c.Rm, c2 + 850, c2 + 1300, 'W');
  add('wardrobe', 'f', c.P3p, c.P1p, c.Jp, c.Bm, 'E');
  add('desk', 'f', c.P1p, c.P1p + 550, c.Tp + 150, c.Tp + 1250, 'E');
  add('chair', 'f', c.P1p + 430, c.P1p + 880, c.Tp + 475, c.Tp + 925, 'W');
  // гардероб: полки буквой П, проход посередине напротив проёма
  add('closet', 'f', c.WLp, c.WLp + 500, c.Bp, c.LWm, 'E');
  add('closet', 'f', c.Rm - 500, c.Rm, c.Bp, c.LWm, 'W');
  add('closet', 'f', c.WLp + 500, c.Rm - 500, c.Bp, c.Bp + 450, 'S');
  // прихожая: шкаф во всю нишу, банкетка с вешалкой между дверью котельной и входом
  add('wardrobe', 'f', c.W2m - Math.min(650, c.W2m - c.BATHm), c.W2m, c.BMp, c.Bo, 'W');
  add('bench', 'f', c.XWp, c.XWp + 300, c.d2b + 100, c.Bo - 50, 'E');

  // санузел с ванной: ванна вдоль перегородки, унитаз у стояка, тумба с раковиной у входа
  const tubL = (c.RLm - c.BATHp) - 1700 >= 800 ? 1700 : 1600;
  add('tub', 's', c.BATHp, c.BATHp + tubL, c.BMm - 700, c.BMm, 'N');
  const a1 = (c.BATHp + tubL + c.RLm) / 2;
  add('toilet', 's', a1 - 200, a1 + 200, c.BMm - 650, c.BMm, 'N');
  const v1 = (c.LWp + c.BMm - 700) / 2;
  add('vanity', 's', c.BATHp, c.BATHp + 450, v1 - 300, v1 + 300, 'E');
  // санузел при спальне: душ 900 × 900 в углу, унитаз рядом со стояком, раковина у стены прихожей
  add('shower', 's', c.W2p, c.W2p + 900, c.BMp, c.BMp + 900, 'S', { glass: 'fr' });
  const a2 = (c.W2p + 900 + c.RLm) / 2;
  add('toilet', 's', a2 - 200, a2 + 200, c.BMp, c.BMp + 650, 'S');
  const v2 = (c.BMp + 900 + c.Bo) / 2;
  add('vanity', 's', c.W2p, c.W2p + 450, v2 - 300, v2 + 300, 'E');

  // котельная: электрокотёл на вентблоке (анкеры — только между каналами), водонагреватель — напольный, в углу у вентблока
  // и западной стены: 150 л с водой ~190 кг на вентблок не вешают; фильтры и коллектор у ввода воды;
  // вдоль стены кухни — колонна «стиральная, на ней сушильная» у вентблока, рядом свободное место и рукомойник, у окна — стеллаж
  add('ek', 's', c.Lp + 700, c.Lp + 1110, c.VBB, c.VBB + 310, 'S', { label: 'Электрокотёл', top: 1.75, info: 'ek' });
  add('heater', 's', c.Lp + 20, c.Lp + 620, c.VBB + 20, c.VBB + 620, 'E', { label: 'Водонагреватель напольный', top: 1.34, info: 'heater' });
  // группа безопасности водонагревателя — на западной стене между баком и фильтрами ввода: кран, обратный клапан,
  // предохранительный клапан 7 бар, воронка сброса у пола; трубы — к верху бака (бак ГВС 8 л — по желанию, на тройник)
  add('dhwkit', 's', c.Lp, c.Lp + 100, c.VBB + 628, c.VBB + 748, 'E', { info: 'dhwkit' });
  for (const k of [0, 1]) {
    const y = c.water.y - 560 + k * 180;
    add('filter', 's', c.Lp + 5, c.Lp + 115, y - 55, y + 55, 'E');
  }
  add('manifold', 's', c.Lp, c.Lp + 110, c.water.y - 260, c.water.y + 140, 'E', { label: 'Коллектор воды', top: 0.75 });
  { const dk = out.find(f => f.t === 'dhwkit'), wh = out.find(f => f.t === 'heater'), mf = out[out.length - 1];
    if (dk && wh) Object.assign(dk, { heater: { x0: wh.x0, x1: wh.x1, y0: wh.y0, y1: wh.y1 }, manifold: { x0: mf.x0, x1: mf.x1, y0: mf.y0, y1: mf.y1 } }); }
  add('washer', 's', c.VB + 60, c.VB + 660, c.BTp, c.BTp + 650, 'S', { label: 'Стиральная и сушильная', top: 1.72 });
  add('dryer', 's', c.VB + 60, c.VB + 660, c.BTp, c.BTp + 650, 'S', { lift: 0.87 });
  add('handbasin', 's', c.VB + 1340, c.VB + 1790, c.BTp, c.BTp + 360, 'S', { label: 'Рукомойник', top: 0.86 });
  add('shelf', 'f', c.ok1[1] + 120, c.ok1[1] + 920, c.Bo - 400, c.Bo, 'N');
  // коллектор санузлов — на стене за тумбой раковины в санузле с ванной, ниже сифона: доступ — открыть дверцы тумбы.
  // Холодная — 6 выходов, горячая — 4: каждый прибор обоих санузлов своей трубой; слив раковины — перед ним
  add('manifold', 's', c.BATHp, c.BATHp + 110, v1 - 200, v1 + 200, 'E', { label: 'Коллектор санузлов', top: 0.4, key: 'bath', n: 6 });
  return out;
}

/* ---------- Системы дома: отопление, вентиляция, электрика, участок, смета, проходы через ленты ----------
   Всё считается от граней стен и мебели, поэтому работает при любой толщине стены (в проекте — 300). */
// СП 131.13330.2025 (действует с 09.09.2025 вместо ред. 2020): пятидневка 0,92 — табл. 5.1; отопительный период ≤ 8 °C —
// там же; средние месячные и за год — табл. 7.1. Один источник для всего: теплопотерь, промерзания, календаря работ.
// Участок — в Балтийске: его в таблицах нет, взят ближайший пункт — Калининград; по п. 4.1 для прибрежных пунктов, которых
// нет в таблицах, данные определяют по территориальному управлению Росгидромета (Калининградский ЦГМС)
const CLIMATE = { city: 'Калининград', site: 'Балтийск', tOut: -18, tAvg: 1.6, days: 184, tYear: 8.0,
  month: [-1.7, -1.2, 2.0, 7.1, 12.4, 15.9, 18.0, 17.6, 13.1, 8.4, 3.7, 0.2] };
// стена из пеноблока D500 (λ в условиях Б — между D400 и D600 по СП 50.13330, прил. Т), окна — двухкамерные
const ENV = { lambda: 0.205, rPlaster: 0.05, rsi: 0.115, rse: 0.043, uWin: 1.54, uDoor: 1.6, uCeil: 0.2, uFloor: 0.17,
  uBear: 0.67, h: H_FULL, cAir: 0.34, margin: 1.1 };
const T_IN = { kitchen: 20, room1: 20, room2: 20, room3: 20, wardrobe: 20, hall: 18, entry: 18, bath1: 24, bath2: 24, boiler: 16 };
// Отопление без газа и без дров в котле: электрокотёл греет водяной тёплый пол напрямую (35–45 °C, без смесителей);
// чего полу не хватает в мороз — электроконвекторы под окнами спален и котельной, в санузлах — электросушители;
// кондиционеры — только на охлаждение; кухне-гостиной недостающее даёт конвектор, печь-камин — на отключения света
const EKS = [6, 9, 12];
const CONV = [500, 750, 1000, 1500, 2000];                     // электроконвекторы, Вт
const ETOWEL = [300, 400, 500, 600];                           // электрополотенцесушители, Вт
// водонагреватель: расход — у крана, смешанной воды tUse, л на человека в сутки; холодная — tCold зимой (5 °C — так
// принимают, когда данных нет), за год в среднем tColdY; бак греет до tStore. Литр из бака даёт у крана
// (tStore − tCold)/(tUse − tCold) л, при разборе слои смешиваются — полезно eff объёма. Потери бака — loss кВт·ч в сутки.
// Таймер KT1 разрешает нагрев в часы night (ночью дом почти ничего не берёт; тариф у заказчика одинаковый) и day (дневной догрев перед вечером); prof — доли суточного
// расхода по часам 0…23: утро и вечер. valve — клапан группы безопасности, бар (по паспорту бака)
const DHW = { litres: 150, kw: 2, people: 5, lpd: 50, tUse: 40, tCold: 5, tColdY: 9, tStore: 65, eff: 0.9, loss: 1.3, valve: 7,
  night: [23, 7], day: [14, 17],
  prof: [0, 0, 0, 0, 0, 0, 0.10, 0.15, 0.12, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.06, 0.10, 0.14, 0.12, 0.06, 0.04] };
function dhwCalc(D) {
  const c = 1.163 / 1000, dTu = D.tUse - D.tCold;                       // кВт·ч на литр и градус
  const need = D.people * D.lpd, k = (D.tStore - D.tCold) / dTu;
  const full = D.litres * k * D.eff;                                     // литров у крана от полного бака
  const eTank = D.litres * (D.tStore - D.tCold) * c, eNeed = need * dTu * c, eDay = eNeed + D.loss;
  const inWin = (h, w) => (w[0] < w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1]);
  // по часам, литры у крана: разбор, потери, нагрев в разрешённые часы — не больше полного бака; три дня до установившегося
  const sim = wins => {
    let R = full, min = full, short = 0, eHeat = 0, eDayWin = 0;
    const lph = D.kw / (dTu * c) * D.eff, lossH = D.loss / 24 / (dTu * c) * D.eff;
    for (let day = 0; day < 4; day++) for (let h = 0; h < 24; h++) {
      R -= need * D.prof[h] + lossH;
      if (R < 0) { if (day === 3) short += -R; R = 0; }
      if (wins.some(w => inWin(h, w))) { const add = Math.min(lph, full - R); R += add; if (day === 3) { eHeat += add / lph * D.kw; if (inWin(h, D.day)) eDayWin += add / lph * D.kw; } }
      if (day === 3) min = Math.min(min, R);
    }
    return { min, short, eHeat, eDay: eDayWin };
  };
  const night = sim([D.night]), both = sim([D.night, D.day]);
  const hours = eTank / D.kw, nightH = (D.night[1] - D.night[0] + 24) % 24;
  return { litres: D.litres, kw: D.kw, people: D.people, lpd: D.lpd, need, k, full, eTank, eNeed, eDay, hours, nightH, night, both,
    cover: full / need, day: eDay, year: (need * (D.tUse - D.tColdY) * c + D.loss) * 365, tUse: D.tUse, tCold: D.tCold, tStore: D.tStore, tColdY: D.tColdY,
    valve: D.valve, win: { night: D.night, day: D.day }, ok: both.short < 1 && hours <= nightH };
}
// печь-камин: от западной стены и от северной, габарит, мощность, дымоход и сколько свободно до мебели
// приточно-вытяжная установка с рекуператором (решение заказчика 2026-11-02): воздух с улицы — через решётку в восточном
// фронтоне, в комнаты — через потолок; вытяжка санузлов и кухни — через неё же, выброс — во фронтон. eta — отдача тепла
// (противоточный пластинчатый, с запасом на оттайку), pre — электропреднагрев от обмерзания, fan — вентиляторы
const MVHR = { eta: 0.75, qNom: 350, pre: 1.0, fan: 0.12, w: 1000, d: 640, h: 300, gZ: 3300, gIn: 3200, gOut: 5800 };

/* ---------- Аэродинамика вентиляции: потери давления в сети и нужный напор рекуператора ----------
   Трение — по Альтшулю: λ = 0,11·(k/d + 68/Re)^0,25, k — шероховатость гибкого утеплённого воздуховода, растянутого
   без провисов (у жёсткого оцинкованного — 0,1 мм, у сжатого гибкого — в 2–3 раза хуже). Местные потери — ζ·ρv²/2:
   отвод 90° — 0,35, тройник на ответвление — 1,0, на проход — 0,3 (по скорости после него). Решётки, диффузоры и клапаны —
   по типичным паспортам на этих расходах, с регулятором в среднем положении; шумоглушитель — 10 Па. Расходы — назначенные.
   Итог — какой свободный напор нужен установке на каждой стороне (приток: улица → комнаты; вытяжка: комнаты → улица) */
const VAE = { rho: 1.2, nu: 1.5e-5, k: 1.0, zBend: 0.35, zTeeB: 1.0, zTeeS: 0.3, sil: 10, grille: 15,
  term: { sup: 20, supW: 10, ext: 25, extW: 15 }, d: { sup: 125, ext: 125, out: 160 }, vMain: 4, vBr: 3, avail: 150 };
function ventAero(L) {
  const V = L.sys.vent, rf = L.sys.roof, u = V.unit, up = V.points.find(p => p.kind === 'unit');
  if (!V || !u || !up || !up.ports) return null;
  const lev = V.lev, zA = lev.sup, zc = rf.z.ceil;
  const K = p => `${Math.round(p[0])},${Math.round(p[1])}`, P = s => s.split(',').map(Number);
  const dyn = (q, d) => { const v = q / 3600 / (Math.PI * (d / 1000) ** 2 / 4); return { v, pd: VAE.rho * v * v / 2 }; };
  const fr = (q, d) => { const { v, pd } = dyn(q, d), Re = v * d / 1000 / VAE.nu, lam = 0.11 * (VAE.k / d + 68 / Re) ** 0.25; return lam / (d / 1000) * pd; };   // Па/м
  const dirOf = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return l ? [dx / l, dy / l] : null; };
  const side = (kind, port, terms) => {
    const adj = new Map(), d = VAE.d[kind], rise = (lev[kind] - u.z1) / 1000, link = (a, b) => { const ka = K(a), kb = K(b); if (ka === kb) return; for (const [x, y] of [[ka, kb], [kb, ka]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); } };
    V.ducts.forEach((pts, i) => { if (V.duk[i] !== kind) return; for (let j = 0; j < pts.length - 1; j++) link(pts[j], pts[j + 1]); });
    for (const k of [...adj.keys()]) { const [x, y] = P(k); if (x >= u.x0 - 1 && x <= u.x1 + 1 && y >= u.y0 - 1 && y <= u.y1 + 1 && k !== K(port)) link([x, y], port); }
    const root = K(port), par = new Map([[root, null]]), order = [root];
    for (let i = 0; i < order.length; i++) for (const n of adj.get(order[i]) || []) if (!par.has(n)) { par.set(n, order[i]); order.push(n); }
    const flow = new Map(), tl = [];
    for (const p of V.points.filter(q => terms.includes(q.kind))) {
      let k = K([p.x, p.y]);
      if (!par.has(k)) k = [...par.keys()].reduce((m, n) => { const [x, y] = P(n), [a, b] = P(m); return Math.hypot(x - p.x, y - p.y) < Math.hypot(a - p.x, b - p.y) ? n : m; }, root);
      tl.push({ p, k });
      for (let n = k; n; n = par.get(n)) flow.set(n, (flow.get(n) || 0) + p.q);
    }
    const paths = tl.map(({ p, k }) => {
      const nodes = []; for (let n = k; n; n = par.get(n)) nodes.unshift(n);
      let len = 0, dpF = 0, dpL = 0, vMax = 0;
      const q0 = flow.get(nodes[1] || root) || p.q, r0 = dyn(q0, d);
      dpF += fr(q0, d) * rise; dpL += 2 * VAE.zBend * r0.pd + VAE.sil;          // подъём от патрубка на чердак: два отвода, шумоглушитель
      for (let i = 1; i < nodes.length; i++) {
        const a = P(nodes[i - 1]), b = P(nodes[i]), q = flow.get(nodes[i]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 1000, r = dyn(q, d);
        len += l; dpF += fr(q, d) * l; vMax = Math.max(vMax, r.v);
        if (i >= 2) {
          const a0 = P(nodes[i - 2]), d1 = dirOf(a0, a), d2 = dirOf(a, b), turn = d1 && d2 && Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) < 0.5;
          const tee = (adj.get(nodes[i - 1]) || new Set()).size > 2;
          dpL += (tee ? (turn ? VAE.zTeeB : VAE.zTeeS) : turn ? VAE.zBend : 0) * r.pd;
        }
      }
      const rq = dyn(p.q, d), wall = p.kind.endsWith('W'), drop = wall ? 0 : (lev[kind] - zc) / 1000;
      dpF += fr(p.q, d) * drop; dpL += VAE.zBend * rq.pd + VAE.term[p.kind];
      return { p, room: p.room, kind: p.kind, q: p.q, len: len + rise + drop, dpF, dpL, dp: dpF + dpL, vMax, vEnd: rq.v };
    });
    const max = paths.reduce((m, q) => (q.dp > m.dp ? q : m), paths[0]);
    for (const q of paths) q.trim = max.dp - q.dp;
    let vTrunk = 0; for (const [n, q] of flow) if (n !== root) vTrunk = Math.max(vTrunk, dyn(q, d).v);
    return { paths, max, vTrunk };
  };
  const ext = (port, first) => {
    const i = V.ducts.findIndex((pts, j) => V.duk[j] === 'out' && (K(pts[0]) === K(port) || K(pts[pts.length - 1]) === K(port)));
    const pts = V.ducts[i] || [], d = VAE.d.out, q = up.q, r = dyn(q, d);
    const rise = (lev.out - u.z1) / 1000;
    let len = rise, turns = 2;
    for (let j = 0; j < pts.length - 1; j++) len += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]) / 1000;
    for (let j = 1; j < pts.length - 1; j++) { const d1 = dirOf(pts[j - 1], pts[j]), d2 = dirOf(pts[j], pts[j + 1]); if (d1 && d2 && Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) < 0.5) turns++; }
    const dpF = fr(q, d) * len, dpL = turns * VAE.zBend * r.pd + VAE.grille;
    return { name: first, len, turns, v: r.v, dpF, dpL, dp: dpF + dpL };
  };
  const S = side('sup', up.ports.s, ['sup', 'supW']), X = side('ext', up.ports.x, ['ext', 'extW']);
  const inA = ext(up.ports.o, 'забор с улицы'), outA = ext(up.ports.e, 'выброс на улицу');
  const need = { sup: inA.dp + S.max.dp, ext: X.max.dp + outA.dp };
  const vOk = S.vTrunk <= VAE.vMain && X.vTrunk <= VAE.vMain;
  return { S, X, inA, outA, need, q: up.q, vOk, ok: vOk && Math.max(need.sup, need.ext) <= VAE.avail, zA, zc };
}
const STOVE = { fromW: 600, fromN: 80, w: 500, d: 480, h: 950, kw: 8, flue: 150, flueOut: 250, clear: 500, front: 1000 };
const GAINS = 0.45;                                            // бытовые теплопоступления в среднем, кВт
// трубы тёплого пола: шаг, отступ от стен, шаг транзитных труб у входа, предел длины петли
const UFHC = { minR: 80, step: 150, stepBath: 100, edge: 100, pitch: 100, maxLoop: 80000, target: 52000, ts: 26, tsBath: 31 };
const SITE = { bio: 5000, well: 50000, people: 5, perDay: 0.2, waterDepth: 1200, cableDepth: 700, sewerTop: 700, slope: 0.02,
  // станция биоочистки на 5 человек (Астра 5 / Топас 5 / аналог): 1 м³ в сутки, корпус ~1,12 × 1,12 м
  st: { a: 1120, pitGap: 200, base: 200, pump: 'Пр', out: 10000 },
  // высота корпуса по глубине лотка входной трубы: стандарт до 0,6 м, «Миди» 0,6–0,9 м, «Лонг» 0,9–1,4 м
  mods: [{ id: '', max: 600, h: 2360 }, { id: 'Миди', max: 900, h: 2520 }, { id: 'Лонг', max: 1400, h: 3030 }] };

function sum(a) { return a.reduce((p, q) => p + q, 0); }
// 1 труба, 2 трубы, 5 труб
function plural(n, one, few, many) { const m = Math.abs(n) % 100, d = m % 10; return m > 10 && m < 20 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many; }
const trub = n => `${n}\u00a0${plural(n, 'труба', 'трубы', 'труб')}`;

// что за каждой стороной помещения: улица, соседнее помещение (и какая стена между ними) или ничего
function roomEnvelope(rooms, walls) {
  const wallAt = (x, y) => walls.find(w => x >= w.x0 - 0.5 && x <= w.x1 + 0.5 && y >= w.y0 - 0.5 && y <= w.y1 + 0.5);
  const roomAt = (x, y) => rooms.find(r => inPoly(r.poly, x, y));
  const env = {};
  for (const r of rooms) {
    const e = { ext: 0, nb: {} }, p = r.poly, STEP = 25;
    for (let i = 0; i < p.length; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
      const horiz = Math.abs(y1 - y2) < 0.5;
      const a = horiz ? Math.min(x1, x2) : Math.min(y1, y2), b = horiz ? Math.max(x1, x2) : Math.max(y1, y2);
      const fixed = horiz ? y1 : x1, mid = (a + b) / 2;
      const s = (horiz ? inPoly(p, mid, fixed + 4) : inPoly(p, fixed + 4, mid)) ? -1 : 1;
      for (let t = a + STEP / 2; t < b; t += STEP) {
        const P = d => (horiz ? [t, fixed + s * d] : [fixed + s * d, t]);
        const w = wallAt(...P(3));
        if (!w || w.vent) continue;
        if (w.outer) { e.ext += STEP; continue; }
        const th = horiz ? w.y1 - w.y0 : w.x1 - w.x0;
        const nb = roomAt(...P(th + 20));
        if (!nb) continue;
        const k = nb.id + (w.bearing ? ':b' : ':p');
        e.nb[k] = (e.nb[k] || 0) + STEP;
      }
    }
    env[r.id] = e;
  }
  return env;
}

/* Раскладка петель тёплого пола в одной комнате.
   Ряды идут поперёк стены, у которой трубы входят в комнату (side). Вдоль этой стены — полоса: подача
   идёт по ней к дальнему ряду петли, обратка от ближнего ряда возвращается по ней ко входу. Рядов в петле
   чётное число, поэтому и подача, и обратка оказываются у входа. Чем дальше цель трубы, тем ближе к стене
   её дорожка — тогда трубы не пересекаются. Координаты: u — вдоль стены входа, v — от стены вглубь.
   cfg: side ('N'|'S'|'E'|'W'), wall — координата стены входа, step, edge, pitch, maxLoop,
   door: [a, b] — проём (трубы входят через стену) или inU: u, откуда трубы приходят вдоль полосы,
   ext — длина подводки снаружи для одной трубы (для оценки длины петли) */
// Осевые трассы с круговыми сопряжениями. Все координаты и радиусы в мм.
// Каждый поворот — дуга радиусом UFHC.minR (80 мм = пять диаметров трубы 16 мм), радиус нигде не уменьшается.
// Разворот на 180° при шаге меньше двух радиусов — «груша» из трёх дуг: вершина остаётся на конце ряда,
// а сама петля шире ряда на (2R − шаг)/2 с каждой стороны. Сдвиг вбок меньше двух радиусов — S-изгиб из двух дуг.
// phases — к какой части петли относится точка (supply / rows / ret): по ним трасса делится для чертежа и длин.
function floorTrace(input, phases = []) {
  const R = UFHC.minR, P = [], eps = 1e-6;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const unit = (a, b) => { const d = dist(a, b); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  const fmt = a => a.map(v => +v.toFixed(2)).join(' ');
  for (let i = 0; i < input.length; i++) {
    const p = input[i];
    if (!p || !p.every(Number.isFinite)) continue;
    if (P.length && dist(p, P.at(-1).p) < 0.01) continue;
    const phase = phases[i] || 'rows';
    while (P.length > 1) {
      const a = P.at(-2).p, b = P.at(-1).p, u = unit(a, b), v = unit(b, p);
      if (Math.abs(cross(u, v)) > eps || dot(u, v) < 0 || P.at(-1).phase !== phase) break;
      P.pop();
    }
    P.push({ p: p.slice(), phase });
  }
  const empty = { d: '', points: [], corners: [], primitives: [], samples: [], phSamples: {}, length: 0, minRadius: 0, issues: [], paths: {}, lengths: {} };
  if (!P.length) return empty;
  const bends = new Map(), corners = [], issues = [];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1].p, b = P[i].p, c = P[i + 1].p, u = unit(a, b), v = unit(b, c), cr = cross(u, v);
    if (Math.abs(cr) < eps) continue;
    if (Math.abs(dot(u, v)) > eps) { issues.push({ kind: 'nonOrthogonal', at: b }); continue; }
    const width = dist(b, c), sg = Math.sign(cr);
    if (i + 2 < P.length && width < 2 * R - 0.01 && dot(u, unit(c, P[i + 2].p)) > 0.99999) {
      // сдвиг вбок: две встречные дуги
      const alpha = Math.acos(1 - width / (2 * R)), reach = R * Math.sin(alpha);
      const A = add(b, u, -reach), B = add(c, u, reach), E = add(add(A, u, reach), v, width / 2);
      bends.set(i, { start: A, end: B, last: i + 1, phase: P[i].phase,
        arcs: [{ end: E, center: add(A, v, R), angle: sg * alpha }, { end: B, center: add(B, v, -R), angle: -sg * alpha }] });
      corners.push({ index: i, at: b, r: R, start: A, end: B, kind: 'offset', reach }); i++; continue;
    }
    if (i + 2 < P.length && width < 2 * R - 0.01 && dot(u, unit(c, P[i + 2].p)) < -0.99999) {
      // разворот при малом шаге: «груша» — дуга наружу, большая дуга, дуга обратно
      const alpha = Math.acos((width + 2 * R) / (4 * R)), cs = Math.cos(alpha), sn = Math.sin(alpha), reach = R * (1 + 2 * sn);
      const A = add(b, u, -reach), B = add(c, u, -reach);
      const E1 = add(add(A, u, R * sn), v, R * (cs - 1)), E2 = add(add(A, u, R * sn), v, width - R * (cs - 1));
      const C1 = add(A, v, -R), C2 = add(add(A, u, 2 * R * sn), v, R * (2 * cs - 1)), C3 = add(B, v, R);
      bends.set(i, { start: A, end: B, last: i + 1, phase: P[i].phase,
        arcs: [{ end: E1, center: C1, angle: -sg * alpha }, { end: E2, center: C2, angle: sg * (Math.PI + 2 * alpha) }, { end: B, center: C3, angle: -sg * alpha }] });
      corners.push({ index: i, at: b, r: R, start: A, end: B, kind: 'return', reach, bulge: (2 * R - width) / 2 }); i++; continue;
    }
    const A = add(b, u, -R), B = add(b, v, R), C = add(A, v, R);
    bends.set(i, { start: A, end: B, last: i, phase: P[i].phase, arcs: [{ end: B, center: C, angle: sg * Math.PI / 2 }] });
    corners.push({ index: i, at: b, r: R, start: A, end: B, kind: 'corner' });
  }
  // d — вся трасса; paths и phSamples — по частям петли (для чертежа и 3D), samples — точки по дугам через ~4°
  const prim = [], samples = [P[0].p.slice()], lengths = {}, paths = {}, phSamples = {};
  let d = 'M' + fmt(P[0].p), cur = P[0].p.slice(), length = 0, last = null;
  const push = q => {
    q.start = cur.slice(); prim.push(q); length += q.length; lengths[q.phase] = (lengths[q.phase] || 0) + q.length;
    const cmd = q.kind === 'line' ? 'L' + fmt(q.end) : 'A' + R + ' ' + R + ' 0 ' + (Math.abs(q.angle) > Math.PI + eps ? 1 : 0) + ' ' + (q.angle > 0 ? 1 : 0) + ' ' + fmt(q.end);
    d += ' ' + cmd;
    paths[q.phase] = (paths[q.phase] || '') + (last === q.phase ? ' ' : (paths[q.phase] ? ' M' : 'M') + fmt(q.start) + ' ') + cmd;
    const ph = phSamples[q.phase] || (phSamples[q.phase] = [q.start.slice()]);
    if (q.kind === 'arc') {
      const a0 = Math.atan2(cur[1] - q.center[1], cur[0] - q.center[0]), n = Math.max(3, Math.ceil(Math.abs(q.angle) / 0.07));
      for (let j = 1; j <= n; j++) { const th = a0 + q.angle * j / n, pt = [q.center[0] + R * Math.cos(th), q.center[1] + R * Math.sin(th)]; samples.push(pt); ph.push(pt); }
    } else { samples.push(q.end.slice()); ph.push(q.end.slice()); }
    cur = q.end.slice(); last = q.phase;
  };
  const line = (end, phase, dir, at) => {
    if (dist(cur, end) < 0.001) return;
    // поворот не помещается: соседние дуги налезают друг на друга
    if (dir && dot([end[0] - cur[0], end[1] - cur[1]], dir) < -0.01) issues.push({ kind: 'shortSegment', at: at || end, shortBy: dist(cur, end) });
    push({ kind: 'line', end, phase, length: dist(cur, end) });
  };
  for (let i = 1; i < P.length; i++) {
    const bend = bends.get(i), dir = unit(P[i - 1].p, P[i].p);
    if (!bend) { line(P[i].p, P[i].phase, dir); continue; }
    line(bend.start, bend.phase, dir, P[i].p);
    for (const a of bend.arcs) if (Math.abs(a.angle) > eps) push({ kind: 'arc', ...a, r: R, phase: bend.phase, length: R * Math.abs(a.angle) });
    i = bend.last;
  }
  return { d, points: P.map(q => q.p), corners, primitives: prim, samples, phSamples, length, minRadius: corners.length ? R : 0, issues, paths, lengths };
}
// вся петля одной трассой: подача, змейка, обратка
function traceLoop(l) {
  const points = [], phases = [];
  for (const key of ['supply', 'rows', 'ret']) for (const p of l[key]) { points.push(p); phases.push(key); }
  return floorTrace(points, phases);
}
// длина трассы внутри многоугольников комнат: прямые и дуги режутся по границам
function traceInsideRooms(trace, polys) {
  let length = 0;
  for (const p of trace.primitives) {
    const th0 = p.kind === 'arc' ? Math.atan2(p.start[1] - p.center[1], p.start[0] - p.center[0]) : 0;
    const at = t => (p.kind === 'line' ? [p.start[0] + (p.end[0] - p.start[0]) * t, p.start[1] + (p.end[1] - p.start[1]) * t]
      : [p.center[0] + p.r * Math.cos(th0 + p.angle * t), p.center[1] + p.r * Math.sin(th0 + p.angle * t)]);
    const cuts = [0, 1];
    for (const poly of polys) for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], v = [b[0] - a[0], b[1] - a[1]];
      if (p.kind === 'line') {
        const u = [p.end[0] - p.start[0], p.end[1] - p.start[1]], q = [a[0] - p.start[0], a[1] - p.start[1]], den = u[0] * v[1] - u[1] * v[0];
        if (Math.abs(den) < 1e-9) continue;
        const t = (q[0] * v[1] - q[1] * v[0]) / den, s = (q[0] * u[1] - q[1] * u[0]) / den;
        if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
      } else {
        const q = [a[0] - p.center[0], a[1] - p.center[1]], A = v[0] ** 2 + v[1] ** 2, B = 2 * (q[0] * v[0] + q[1] * v[1]), C = q[0] ** 2 + q[1] ** 2 - p.r ** 2, D = B * B - 4 * A * C;
        if (D < 0 || A === 0) continue;
        for (const s of [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]) if (s >= 0 && s <= 1) {
          let dd = Math.atan2(a[1] + v[1] * s - p.center[1], a[0] + v[0] * s - p.center[0]) - th0;
          dd = p.angle > 0 ? (dd + Math.PI * 4) % (Math.PI * 2) : -((-dd + Math.PI * 4) % (Math.PI * 2));
          const t = dd / p.angle;
          if (t > 0 && t < 1) cuts.push(t);
        }
      }
    }
    cuts.sort((x, y) => x - y);
    for (let i = 0; i < cuts.length - 1; i++) { const xy = at((cuts[i] + cuts[i + 1]) / 2); if (polys.some(poly => inPoly(poly, xy[0], xy[1]))) length += (cuts[i + 1] - cuts[i]) * p.length; }
  }
  return length;
}

// проверка трасс тёплого пола по осям труб: шаг 8 мм вдоль трассы.
// cross — трубы ближе диаметра (16 мм) друг к другу; wall — труба внутри стены не в двери, не в проёме и не в отверстии;
// furniture — змейка под кухонной тумбой, шкафом, ванной, душем, унитазом, печью; плюс то, что нашла сама трасса
function ufhAudit(L) {
  const U = L.sys.heat.ufh, loops = U.loops, out = [], grid = new Map(), seen = new Set();
  const D = 16, fixed = new Set(['base', 'dw', 'fridge', 'wardrobe', 'closet', 'tub', 'shower', 'toilet', 'bench', 'stove']);
  const add = (key, item) => { if (!seen.has(key)) { seen.add(key); out.push(item); } };
  loops.forEach((l, k) => {
    for (const q of l.trace.issues) add(l.id + ':' + q.kind + ':' + q.at.join(','), { kind: q.kind, loop: l.id, at: q.at });
    let st = 0;
    for (const p of l.trace.primitives) {
      const n = Math.max(1, Math.ceil(p.length / 8)), th = p.kind === 'arc' ? Math.atan2(p.start[1] - p.center[1], p.start[0] - p.center[0]) : 0;
      for (let j = 1; j <= n; j++) {
        const u = j / n, pos = st + p.length * u;
        const x = p.kind === 'arc' ? p.center[0] + p.r * Math.cos(th + p.angle * u) : p.start[0] + (p.end[0] - p.start[0]) * u;
        const y = p.kind === 'arc' ? p.center[1] + p.r * Math.sin(th + p.angle * u) : p.start[1] + (p.end[1] - p.start[1]) * u;
        const gx = Math.floor(x / 24), gy = Math.floor(y / 24);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const q of grid.get((gx + dx) + ',' + (gy + dy)) || []) {
          if (q.k === k && Math.abs(q.s - pos) < 400) continue;
          const d = Math.hypot(q.x - x, q.y - y);
          if (d < D - 0.1) add('x:' + Math.min(k, q.k) + ':' + Math.max(k, q.k), { kind: 'cross', loop: l.id, other: loops[q.k].id, at: [x, y], d });
        }
        const key = gx + ',' + gy;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push({ x, y, k, s: pos });
        for (const w of L.walls) {
          if (w.vent || x <= w.x0 + 0.5 || x >= w.x1 - 0.5 || y <= w.y0 + 0.5 || y >= w.y1 - 0.5) continue;
          const a = w.dir === 'x' ? x : y;
          if (w.openings.some(o => o.kind !== 'win' && a >= o.a + 8 && a <= o.b - 8)) continue;
          if (U.holes.some(h => h.wall === w.id && h.at.some(v => Math.abs(v - (h.along === 'x' ? x : y)) <= 22))) continue;
          add('w:' + l.id + ':' + w.id, { kind: 'wall', loop: l.id, wall: w.id, at: [x, y] });
        }
        if (p.phase === 'rows') for (const f of L.furniture) if (fixed.has(f.t) && x > f.x0 + 8 && x < f.x1 - 8 && y > f.y0 + 8 && y < f.y1 - 8)
          add('f:' + l.id + ':' + f.t + ':' + f.x0, { kind: 'furniture', loop: l.id, item: f.t, at: [x, y] });
      }
      st += p.length;
    }
  });
  const ret = U.loops.flatMap(l => l.trace.corners.filter(c => c.kind === 'return'));
  return { issues: out, loops: loops.length, r: UFHC.minR, returns: ret.length, bulge: ret.length ? Math.max(...ret.map(c => c.bulge)) : 0 };
}
function ufhRoomLayout(poly, obst, cfg) {
  const S = cfg.side, Wl = cfg.wall, step = cfg.step, edge = cfg.edge, pitch = cfg.pitch;
  const L = (x, y) => (S === 'N' ? [x, y - Wl] : S === 'S' ? [x, Wl - y] : S === 'W' ? [y, x - Wl] : [y, Wl - x]);
  const G = (u, v) => (S === 'N' ? [u, Wl + v] : S === 'S' ? [u, Wl - v] : S === 'W' ? [Wl + v, u] : [Wl - v, u]);
  const lp = poly.map(([x, y]) => L(x, y));
  const lo = obst.map(o => {
    const a = L(o.x0, o.y0), b = L(o.x1, o.y1);
    return { u0: Math.min(a[0], b[0]), u1: Math.max(a[0], b[0]), v0: Math.min(a[1], b[1]), v1: Math.max(a[1], b[1]) };
  });
  const us = lp.map(q => q[0]), U0 = Math.min(...us), U1 = Math.max(...us);
  // ряды: отрезок свободного пола, ближайший к стене входа
  let rows = [];
  const rowStart = cfg.rowCount ? (U0 + U1 - (cfg.rowCount - 1) * step) / 2 : U0 + edge + step / 2;
  const rowEnd = cfg.rowCount ? rowStart + (cfg.rowCount - 1) * step : U1 - edge - step / 2;
  for (let u = rowStart; u <= rowEnd + 1; u += step) {
    const vs = [];
    for (let i = 0; i < lp.length; i++) {
      const [au, av] = lp[i], [bu, bv] = lp[(i + 1) % lp.length];
      if (Math.abs(av - bv) < 0.5 && (au - u) * (bu - u) < 0) vs.push(av);
    }
    vs.sort((a, b) => a - b);
    let ivs = [];
    for (let k = 0; k + 1 < vs.length; k += 2) ivs.push([vs[k] + edge, vs[k + 1] - edge]);
    ivs = ivs.filter(([a, b]) => inPoly(lp, u - step / 2 + 5, (a + b) / 2) && inPoly(lp, u + step / 2 - 5, (a + b) / 2));
    for (const o of lo) if (u > o.u0 && u < o.u1)
      ivs = ivs.flatMap(([a, b]) => (o.v1 <= a || o.v0 >= b ? [[a, b]] : [[a, o.v0], [o.v1, b]].filter(([p, q]) => q - p > 0)));
    ivs = ivs.filter(([a, b]) => b - a >= 300).sort((p, q) => p[0] - q[0]);
    if (!ivs.length || ivs[0][0] > edge + 700) continue;
    rows.push({ u, v0: ivs[0][0], v1: ivs[0][1] });
  }
  const ud = cfg.door ? (cfg.door[0] + cfg.door[1]) / 2 : cfg.inU;
  const len = r => r.v1 - r.v0;
  // делим ряды на петли: поровну по длине, в каждой — чётное число рядов
  const splitInto = n => {
    const total = sum(rows.map(len)), groups = [];
    let cur = [], acc = 0;
    rows.forEach((r, i) => {
      cur.push(r); acc += len(r);
      const left = rows.length - i - 1;
      if (groups.length < n - 1 && acc >= total * (groups.length + 1) / n && cur.length % 2 === 0 && left >= 2) { groups.push(cur); cur = []; }
    });
    if (cur.length) groups.push(cur);
    // нечётную петлю укорачиваем на самый короткий крайний ряд
    return groups.map(g => {
      if (g.length % 2 === 0) return g;
      return len(g[0]) <= len(g[g.length - 1]) ? g.slice(1) : g.slice(0, -1);
    }).filter(g => g.length >= 2);
  };
  const plan = groups => {
    // подача — к дальнему от входа ряду, обратка — от ближнего
    const loops = groups.map(g => {
      const a = g[0], b = g[g.length - 1];
      const far = Math.abs(a.u - ud) >= Math.abs(b.u - ud) ? a : b, near = far === a ? b : a;
      return { rows: g, s: far, e: near };
    });
    const pipes = [];
    loops.forEach((lp2, k) => { pipes.push({ loop: k, kind: 'S', t: lp2.s.u }, { loop: k, kind: 'R', t: lp2.e.u }); });
    const side = p => Math.sign(p.t - ud) || 1, dist = p => Math.abs(p.t - ud);
    for (const p of pipes) p.idx = pipes.filter(q => side(q) === side(p) && dist(q) > dist(p) + 0.5).length;
    // начало рядов у стены входа отодвигаем на число труб, идущих мимо
    const vNear = r => {
      const sg = Math.sign(r.u - ud) || 1, d = Math.abs(r.u - ud);
      const pass = pipes.filter(p => side(p) === sg && dist(p) > d + 0.5).length;
      return Math.max(r.v0, edge + pass * pitch);
    };
    const res = loops.map((lp2, k) => {
      const ord = lp2.s.u < lp2.e.u ? lp2.rows.slice() : lp2.rows.slice().reverse();
      const R = ord.map(r => ({ u: r.u, n: vNear(r), f: r.v1 }));
      // перемычки: у дальнего края — по короткому ряду, у ближнего — по дальнему от стены началу
      for (let j = 0; j + 1 < R.length; j++) {
        if (j % 2 === 0) { const f = Math.min(R[j].f, R[j + 1].f); R[j].f = f; R[j + 1].f = f; }
        else { const n = Math.max(R[j].n, R[j + 1].n); R[j].n = n; R[j + 1].n = n; }
      }
      const pts = [];
      R.forEach((r, j) => {
        if (j % 2 === 0) pts.push([r.u, r.n], [r.u, r.f]);
        else pts.push([r.u, r.f], [r.u, r.n]);
      });
      const S0 = pipes.find(p => p.loop === k && p.kind === 'S'), R0 = pipes.find(p => p.loop === k && p.kind === 'R');
      return { k, pts, S: S0, R: R0, area: sum(R.map(r => r.f - r.n)) * step / 1e6, rowsLen: sum(R.map(r => r.f - r.n)) + (R.length - 1) * step };
    });
    // где трубы входят: через проём (слева уходящие — левее, самая дальняя — с краю) или вдоль полосы
    const lane = p => edge + p.idx * pitch;
    if (cfg.door) {
      const Lp = pipes.filter(p => side(p) < 0).sort((p, q) => p.idx - q.idx), Rp = pipes.filter(p => side(p) > 0).sort((p, q) => p.idx - q.idx);
      Lp.forEach((p, i) => { p.uIn = ud - pitch / 2 - (Lp.length - 1 - i) * pitch; });
      Rp.forEach((p, i) => { p.uIn = ud + pitch / 2 + (Rp.length - 1 - i) * pitch; });
      for (const p of pipes) p.vIn = 0;
    } else {
      // трубы приходят вдоль полосы с той стороны, где рядов нет: внешняя дорожка (idx 0) — дальше всех от рядов,
      // по ней труба и сворачивает последней (cfg.inStep — шаг подводок там, где они подходят)
      const away = -(Math.sign(rows[0].u - ud) || 1), n = pipes.length;
      for (const p of pipes) { p.uIn = ud + away * (n - 1 - p.idx) * (cfg.inStep || pitch); p.vIn = lane(p); }
    }
    for (const p of pipes) {
      const l = lane(p);
      p.band = [[p.uIn, p.vIn], [p.uIn, l], [p.t, l]].filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.5);
      p.bandLen = sum(p.band.slice(1).map((q, i) => Math.hypot(q[0] - p.band[i][0], q[1] - p.band[i][1])));
    }
    for (const r of res) r.len = r.rowsLen + r.S.bandLen + r.R.bandLen + 2 * (cfg.ext || 0);
    return { loops: res, pipes };
  };
  // Сравниваем полную длину, включая полосы у стен и подводки, а не только прямые ряды.
  // Границы зон сдвигаются попарно: оба конца каждой змейки остаются у входа.
  if (rows.length % 2) rows = len(rows[0]) <= len(rows[rows.length - 1]) ? rows.slice(1) : rows.slice(0, -1);
  const balanced = n => {
    let best = null, score = Infinity;
    const visit = (start, groups) => {
      const left = n - groups.length;
      if (left === 1) {
        const result = plan([...groups, rows.slice(start)]);
        const lengths = result.loops.map(l => l.len), avg = sum(lengths) / lengths.length;
        const v = sum(lengths.map(l => (l - avg) ** 2));
        if (v < score) { score = v; best = result; }
        return;
      }
      for (let end = start + 2; end <= rows.length - 2 * (left - 1); end += 2)
        visit(end, [...groups, rows.slice(start, end)]);
    };
    if (n <= 3 && rows.length >= n * 2) visit(0, []);
    return best || plan(splitInto(n));
  };
  let out = null;
  for (let n = cfg.count || 1; n <= 8; n++) {               // count — с какого числа петель начинать; длиннее 80 м — ещё одна
    out = balanced(n);
    if (Math.max(...out.loops.map(l => l.len)) <= cfg.maxLoop) break;
  }
  // в мировые координаты
  const W = pts => pts.map(([u, v]) => G(u, v));
  for (const l of out.loops) {
    l.path = W(l.pts);
    l.supply = W(l.S.band);
    l.ret = W(l.R.band.slice().reverse());
    l.inS = G(l.S.uIn, l.S.vIn); l.inR = G(l.R.uIn, l.R.vIn);
    const xs = l.path.map(q => q[0]), ys = l.path.map(q => q[1]);
    l.box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    l.c = [(l.box.x0 + l.box.x1) / 2, (l.box.y0 + l.box.y1) / 2];
  }
  return { rows, loops: out.loops, pipes: out.pipes, ud, G, L };
}

/* ---------- Кровля и перекрытие: по проекту «Микеа 3», пересчитано под фундамент 13 × 9 ----------
   Двускатная, конёк вдоль 13 м посередине дома, уклон 22°. Над кухней-гостиной — свод по стропилам: три прогона из досок 50 × 250 на гвоздях —
   коньковый и два боковых посередине скатов — лежат на западном и внутреннем фронтонах, каждый на своей бетонной пятке
   со шпильками М16; стропила свода опираются на Мауэрлат, боковой прогон и конёк.
   Над остальным домом — холодный чердак: балки перекрытия по Мауэрлату и продольной стене, коньковый прогон на стойках
   с лежня. Продольная стена смещена от конька на 0,28 м, поэтому лежень лежит на балках у самой стены; под каждой
   стойкой балка тройная, а сами стойки — над простенками продольной стены, не над дверями. Отметки — от чистого пола, мм;
   на плане x — на восток, y — на юг. */
// проветривание холодных чердаков: решётки во фронтонах (ширина × высота, мм) — над котельной и две на восточном; их
// свободное сечение с сеткой — kG от размера; перфорированный софит карниза — не меньше soffit см² на метр (по паспорту)
const AV = { gW: [400, 150], gE: [600, 300], kG: 0.5, soffit: 100 };
const ROOF = {
  pitch: 22, eave: 650, over: 700, down: 300,   // уклон, °; вынос карниза и на фронтонах; водосточные трубы — в 300 мм от углов по фасаду
  floor: 100, masonry: MAS_H, belt: 250,         // чистый пол над поясом по ФБС; кладка стен — 8 целых рядов и доборный в полблока (147 мм): потолок комнат +2,849; верхний пояс
  ml: { b: 200, h: 150, off: 95 },               // Мауэрлат 200 × 150, наружная грань в 95 мм от фасада (как в проекте)
  raft: { b: 50, h: 200, step: 590 },            // стропила
  notch: 60,                                     // запил стропила на Мауэрлат — глубина поперёк доски, мм: 0,3 высоты (не больше 1/3)
  joist: { b: 50, h: 200 },                      // балки чердачного перекрытия
  purV: { b: 150, h: 250 },                      // коньковый прогон свода — пакет из 3 досок 50 × 250
  purS: { b: 200, h: 250 },                      // боковые прогоны свода — пакеты из 4 досок, посередине пролёта стропил
  purE: { b: 150, h: 200 },                      // коньковый прогон над чердаком
  post: { b: 150, h: 150, max: 2700 },           // стойки под ним, шаг не больше
  lezh: { b: 150, h: 150 },                      // лежень под стойками
  pad: { l: 400, h: 150 },                       // бетонные пятки под прогонами
  gap: 20,                                       // от кладки фронтона до низа стропил — пена и утеплитель
  under: 89,                                     // от низа стропил до натяжного потолка свода по вертикали: брусок 50 поперечного слоя, багет и зазор ~40
  ceil: 60,                                      // от низа балок до натяжного потолка комнат: обрешётка 25 под балками, профиль и зазор 35
  ceilBat: { b: 100, h: 25, step: 400 },         // обрешётка под балками: держит пароизоляцию и утеплитель, к ней — закладные потолка
  ins: 250, lam: 0.042,                          // минвата: 200 между стропилами или балками и 50 поперёк
  grate: 300,                                    // колосник печи над полом
  load: { sg: 1.0, mu: 1.25, gfS: 1.4, gfG: 1.2, live: 0.7, gfL: 1.3, w0: 0.38, kz: 0.75, cw: 1.2, gfW: 1.4 },
  wood: { R: 13, Rg: 15, Rs: 1.6, Rc: 13, R90: 3, R90w: 4, E: 10000, rho: 500 },   // R90 — местное смятие поперёк волокон, R90w — под шайбой (СП 64, табл. 3)
  defl: 200
};
// прогоны свода — пакет досок на гвоздях (решение заказчика, клеёный брус не рассматриваем). Доски — камерной сушки 50 × 250 целой
// длины 6 м (прогоны короче — стыков нет), на ребро, сшиты гвоздями; работают как сумма досок, груз от стропил — на все сразу.
// Расчётное сопротивление — как у цельной сосны 2-го сорта, в запас × k на неравномерную работу досок пакета
const PUR = { mode: 'boards', t: 50, len: 6000, k: 0.9, nail: { d: 4, l: 100, s: 300, kg: 0.0095 }, bolt: 600,
  sec: { boards: { V: { b: 150, h: 250, n: 3 }, S: { b: 200, h: 250, n: 4 } } } };
const purSec = () => PUR.sec.boards;
// подписи: «3 доски 50×250 на гвоздях»
const purTxt = s => `${s.n} ${plural(s.n, 'доска', 'доски', 'досок')} ${PUR.t}×${s.h} на гвоздях`;
const VKEY = () => PUR.mode + (ELV.gen ? '' : ':nogen');
// покрытие — профнастил: вес по скату, кПа; толщина над стропилами, мм (контробрешётка 50, обрешётка 25, профнастил С21)
const COVERS = {
  prof: { id: 'prof', name: 'Профнастил', g: 0.09, top: 95,
    pie: ['Профнастил С21, 0,5 мм, Пурал', 'Обрешётка 25×100 с шагом 350', 'Контробрешётка 50×50 по стропилам — вентзазор 50 мм', 'Ветрозащитная мембрана'] }
};
// ветер на покрытие и крепёж, снегозадержатели, водосток, фронтоны — оценка: СП 20.13330.2016 (п. 11.1 и 11.2 — ветер
// с пульсацией и пиковый, местность А: морской берег), СП 64.13330.2017 (выдёргивание гвоздей и шурупов),
// СП 17.13330.2017 (снегозадержание), СП 30.13330.2020 (расход дождя), СП 15.13330.2020 (кладка)
const RW = {
  k: [[5, 0.75], [10, 1.0]], zeta: [[5, 0.85], [10, 0.76]],   // k(ze) и ζ(ze), местность А
  nu: 0.85,                                    // корреляция пульсаций — для стропил и фронтонов
  cpEdge: 2.0, cpMid: 1.2, edge: 1000,         // пиковый отсос у краёв (полоса ~1 м) и в середине ската
  batS: 350,                                   // шаг обрешётки
  scr: { d: 4.8, l1: 22, perE: 4, perM: 2 },   // саморез 4,8 × 35 в доску 25; на метр ряда: у краёв — в каждую волну С21, в середине — через волну
  bat: { nails: 2, d: 3.0, l1: 45, screwD: 4.5, screwL1: 42 },                       // обрешётка к контробрешётке: 2 гвоздя 3,0 × 70 или саморез 4,5 × 70
  cb: { nailD: 3.5, nailL1: 40, nailS: 300, screwD: 5, screwL1: 45, screwS: 400 },  // контробрешётка к стропилу: гвозди 3,5 × 90 через 300 или саморезы 5 × 100 через 400
  Rn: 0.3, Rs: 1.0,                            // выдёргивание, МПа: гвоздь, шуруп
  snowMu: 1.0,                                 // снег на снегозадержатель — равномерный
  rain: { q20: 80, n: 0.67 }, pipe: 80,        // дождь: q20, л/с с га, и показатель n; м² проекции на трубу Ø90 — нижняя граница паспортов систем 125/90
  gBlock: 5.5, Rtb: 0.08                       // кладка D500 на клею: вес — как в нагрузках на фундамент (FND.wallG); здесь вес удерживает, лёгкий — в запас (ред. 86, было 6,0), кН/м³; растяжение при изгибе по неперевязанному сечению, МПа — в запас
};
const rwLin = (t, x) => { if (x <= t[0][0]) return t[0][1]; if (x >= t[t.length - 1][0]) return t[t.length - 1][1]; const i = t.findIndex(p => p[0] >= x); return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); };

function roofFbs(S) {
  const { c, W, H, T } = S;
  const R = ROOF, a = R.pitch * Math.PI / 180, ta = Math.tan(a), ca = Math.cos(a);
  const yR = H / 2, mlIn = R.ml.off + R.ml.b, mlC = R.ml.off + R.ml.b / 2;
  const dist = y => Math.min(y, H - y);
  // запил на Мауэрлат — треугольный: площадка по верху бруса и вертикальный упор у наружной грани. Глубина поперёк доски —
  // R.notch: плоскость стропил приподнята над внутренней гранью бруса на lift, площадка — короче ширины бруса
  const lift = Math.max(0, R.ml.b * ta - R.notch / ca), seatY = mlIn - lift / ta;
  const zb = y => zML + lift + (dist(y) - mlIn) * ta;     // низ стропил
  const vR = R.raft.h / ca;
  const zt = y => zb(y) + vR;                               // верх стропил
  const zr = (y, cov) => zt(y) + cov.top / ca;              // верх покрытия
  const zIn = y => zb(y) - R.under;                         // отделка свода
  const z0 = -R.floor, zTop = z0 + R.masonry + R.belt, zML = zTop + R.ml.h;
  const zJT = zML + R.joist.h, zCeil = zML - R.ceil, zLz = zJT + R.lezh.h;
  const z = { belt0: z0, masonry: z0 + R.masonry, top: zTop, ml: zML, joistT: zJT, ceil: zCeil, lezh: zLz,
    ridgeB: zb(yR), ridgeT: zt(yR), ridge: { prof: zr(yR, COVERS.prof) },
    vault: zIn(yR), eaveB: zb(-R.eave), ground: -500 };
  const XWc = (c.XWm + c.XWp) / 2, LWc = (c.LWm + c.LWp) / 2;

  // стропила: шаг не больше 590 между фронтонами, крайние — над фронтонами; на выносах фронтонов — ещё по одной
  const nR = Math.ceil((W - 50) / R.raft.step - 1e-9) + 1, sR = (W - 50) / (nR - 1);
  const xs = Array.from({ length: nR }, (_, i) => 25 + i * sR);
  const barge = [-R.over + 25, W + R.over - 25];
  const rafterLen = (yR + R.eave) / ca;
  const rafters = [...xs.map(x => ({ x, kind: x < c.XWm ? 'vault' : x <= c.XWp ? 'gable' : 'cold' })), ...barge.map(x => ({ x, kind: 'barge' }))];
  for (const r of rafters) if (r.kind !== 'barge' && (Math.abs(r.x - 25) < 1 || Math.abs(r.x - (W - 25)) < 1)) r.kind = 'gable';
  // свесы фронтонов: крайнее стропило лежит, как и все, на Мауэрлате и прогонах — их выпуски за фронтон и есть консоли.
  // К стропилу над фронтоном его держат вставки 50×200 заподлицо по верху, по 4 на скат («лесенка»): сквозь кладку
  // и другие стропила ничего не проходит, на фронтон свес не опирается — зазор под кровлей остаётся
  const outY = Array.from({ length: 4 }, (_, i) => -R.eave + 400 + i * (yR + R.eave - 800) / 3);
  const outs = [];
  for (const [x0, x1, side] of [[barge[0] + R.raft.b / 2, xs[0] - R.raft.b / 2, 'W'], [xs[xs.length - 1] + R.raft.b / 2, barge[1] - R.raft.b / 2, 'E']])
    for (const y of [...outY, ...outY.map(v => H - v)]) outs.push({ x0, x1, y, side, z1: zt(y), z0: zt(y) - R.raft.h });

  // Мауэрлат по северной и южной стенам — с выпусками за фронтоны на вынос свеса: на концах лежат крайние стропила;
  // лежень под балками — по продольной стене
  const ml = [
    { id: 'N', x0: -R.over, x1: W + R.over, y0: R.ml.off, y1: R.ml.off + R.ml.b },
    { id: 'S', x0: -R.over, x1: W + R.over, y0: H - R.ml.off - R.ml.b, y1: H - R.ml.off },
    { id: 'LW', x0: c.XWp, x1: c.Rm, y0: LWc - R.ml.b / 2, y1: LWc + R.ml.b / 2 }
  ];
  // балки перекрытия над чердаком — рядом со стропилами, две на пролёт: север — до продольной стены, юг — от неё;
  // на продольной стене северная и южная встык по оси Мауэрлата, на накладке — по 100 мм опирания каждой
  const jx = xs.filter(x => x > c.XWp + 30 && x < c.Rm - 30);
  const joists = [];
  for (const x of jx) {
    const xc = x + (R.raft.b + R.joist.b) / 2;
    joists.push({ x, xc, y0: R.ml.off, y1: LWc, side: 'N' }, { x, xc, y0: LWc, y1: H - R.ml.off, side: 'S' });
  }
  // торец балки у карниза: на Мауэрлате балка выше плоскости стропил — верхний угол срезают по скату, на 10 мм ниже неё,
  // иначе торцы балок выступят из-под мембраны (на северной и южной стенах)
  const jCut = (() => { const zc = zt(R.ml.off) - 10, d = Math.max(0, zJT - zc); return { d, len: d / ta }; })();
  // котельная: балки поперёк — с западной стены на стену XW, на опорах бруса
  // у южной стены стропила ниже верха балок: последняя балка — там, где низ стропил выше неё
  const bJ1 = Math.min(c.Bo - 60, H - mlIn - R.joist.h / ta - R.joist.b / 2 - 10), bJ0 = c.VBB + 35;   // первая балка — сразу за вентблоком: над ним из каналов поднимаются трубы к кровле
  const nB = Math.max(2, Math.ceil((bJ1 - bJ0) / R.raft.step - 1e-9) + 1);
  const bJ = Array.from({ length: nB }, (_, i) => bJ0 + i * (bJ1 - bJ0) / (nB - 1));
  const boilerJ = bJ.map(y => ({ y, x0: c.Lp, x1: c.XWm }));

  // прогоны: верх — по низу стропил у кромки прогона
  const PSx = purSec(), pur = { mode: 'boards', V: PSx.V, S: PSx.S };
  const purV = { x0: -R.over, x1: XWc, y0: yR - PSx.V.b / 2, y1: yR + PSx.V.b / 2, b: PSx.V.b, h: PSx.V.h, n: PSx.V.n || 0 };
  purV.z1 = zb(purV.y0); purV.z0 = purV.z1 - purV.h;
  // боковые прогоны свода: посередине пролёта стропил, от выноса западного фронтона до стены кухни; верх — по низу стропил
  const yS = mlC + (yR - mlC) / 2;
  const purS = [['N', yS], ['S', H - yS]].map(([id, y]) => ({ id, x0: -R.over, x1: c.XWp - 30, y0: y - PSx.S.b / 2, y1: y + PSx.S.b / 2, b: PSx.S.b, h: PSx.S.h, n: PSx.S.n || 0, yc: y }));
  for (const p of purS) { p.z1 = zb(p.id === 'N' ? p.y0 : p.y1); p.z0 = p.z1 - p.h; }
  const purE = { x0: XWc, x1: W + R.over, y0: yR - R.purE.b / 2, y1: yR + R.purE.b / 2, b: R.purE.b, h: R.purE.h };
  purE.z1 = zb(purE.y0); purE.z0 = purE.z1 - purE.h;
  // стойки: каждая — прямо над балкой, к которой пришиты ещё две доски (тройная балка 150 мм — как стойка). Тройная
  // балка ложится на простенок продольной стены не ближе 200 мм к краю двери или проёма: груз стойки не идёт на перемычку.
  // Шаг — не больше R.post.max; из подходящих балок — наименьшее число стоек, потом наименьший пролёт прогона
  const clearE = c.Rm - c.XWp, x0P = c.XWp, x1P = c.Rm, lwOps = S.lwOps || [], jN0 = joists.filter(j => j.side === 'N');
  const tripW = 3 * R.joist.b, footP = j => [j.xc - R.joist.b / 2, j.xc - R.joist.b / 2 + tripW], pcx = j => j.xc - R.joist.b / 2 + tripW / 2;
  const okP = j => { const [a, b] = footP(j); return a >= x0P + 300 && b <= x1P - 300 && lwOps.every(o => b <= o.a - 200 || a >= o.b + 200); };
  const cand = jN0.filter(okP);
  let pick = null;
  for (let m = 1; m < 1 << cand.length; m++) {
    const sel = cand.filter((_, i) => m >> i & 1), pts = [x0P, ...sel.map(pcx), x1P], sps = pts.slice(1).map((v, i) => v - pts[i]);
    if (Math.max(...sps) > R.post.max) continue;
    const key = [sel.length, Math.max(...sps), Math.max(...sel.map((_, i) => (sps[i] + sps[i + 1]) / 2))];
    if (!pick || key[0] < pick.key[0] || (key[0] === pick.key[0] && (key[1] < pick.key[1] - 1 || (Math.abs(key[1] - pick.key[1]) <= 1 && key[2] < pick.key[2])))) pick = { sel, key };
  }
  // подходящих простенков нет — равный шаг, стойки над ближайшими балками (это покажет проверка перемычек)
  if (!pick) {
    const n = Math.max(2, Math.ceil(clearE / R.post.max - 1e-9)), at = i => x0P + (i + 1) * clearE / n;
    pick = { sel: Array.from({ length: n - 1 }, (_, i) => jN0.reduce((m, j) => (Math.abs(pcx(j) - at(i)) < Math.abs(pcx(m) - at(i)) ? j : m), jN0[0])) };
  }
  const posts = pick.sel.map(j => ({ x: pcx(j), z0: zLz, z1: purE.z0, jx: j.xc }));
  const sisters = pick.sel.flatMap(j => [1, 2].map(k => ({ x: j.x, xc: j.xc + k * R.joist.b, y0: j.y0, y1: j.y1, side: 'N', of: j.xc })));
  const ptsP = [x0P, ...posts.map(p => p.x), x1P], spans = ptsP.slice(1).map((v, i) => v - ptsP[i]);
  const sp = Math.max(...spans), nSpan = spans.length, tribs = posts.map((p, i) => (spans[i] + spans[i + 1]) / 2);
  const lezh = { x0: c.XWp, x1: c.Rm, y0: yR - R.lezh.b / 2, y1: yR + R.lezh.b / 2, z0: zJT, z1: zLz };
  // стыки конькового прогона над чердаком — над стойкой, куски не длиннее 6 м
  const jp = posts.find(p => p.x - purE.x0 <= 6000 && purE.x1 - p.x <= 6000);
  const purEJoints = jp ? [jp.x] : [];
  // пятки: по три на западном и внутреннем фронтонах — под коньковый и боковые прогоны свода; на XW под коньком — ступень
  // под прогон чердака; на восточном фронтоне — одна, под коньковый прогон чердака
  const pad = (id, x0, x1, top, note, yc = yR, pur = 'V') => ({ id, x0, x1, y0: yc - R.pad.l / 2, y1: yc + R.pad.l / 2, z1: top, z0: top - R.pad.h, note, pur });
  const side = p => (p.id === 'N' ? 'северный' : 'южный');
  const pads = [pad('W', 50, T - 50, purV.z0, 'западный фронтон, коньковый прогон'),
    ...purS.map(p => pad('W', 50, T - 50, p.z0, `западный фронтон, ${side(p)} боковой прогон`, p.yc, 'S' + p.id)),
    pad('XW', c.XWm, c.XWp, purV.z0, 'внутренний фронтон, коньковый прогон свода'),
    ...purS.map(p => pad('XW', c.XWm, c.XWp, p.z0, `внутренний фронтон, ${side(p)} боковой прогон`, p.yc, 'S' + p.id)),
    pad('E', W - T + 50, W - 50, purE.z0, 'восточный фронтон, коньковый прогон чердака', yR, 'E')];
  // на внутреннем фронтоне сходятся два коньковых прогона: свода — на западную половину стены, чердака — на восточную, и
  // низ у них на разной высоте. Пятка — ступенчатая, одним бетоном: западная половина — под прогон свода, восточная
  // выше на разницу — под прогон чердака; сетка Ø8 заходит в ступень
  { const pX = pads.find(p => p.id === 'XW' && p.pur === 'V'), dz = purE.z0 - purV.z0;
    if (pX && dz > 5) { pX.step = { x0: XWc, x1: c.XWp, z0: pX.z1, z1: pX.z1 + dz, h: dz }; pX.note = `внутренний фронтон, коньковые прогоны: свода — на западной половине, чердака — на ступени ${Math.round(dz)} мм`; } }

  // фронтоны: от верха пояса до низа стропил (минус зазор); точки контура в координатах (y, z)
  const gProfile = (y0, y1) => {
    const pts = [[y0, zTop]];
    const ys = [y0, ...(yR > y0 && yR < y1 ? [yR] : []), y1];
    for (const y of ys) pts.push([y, Math.max(zTop, zb(y) - R.gap)]);
    pts.push([y1, zTop]);
    return pts;
  };
  const areaYZ = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const [y1, z1] = pts[i], [y2, z2] = pts[(i + 1) % pts.length]; s += y1 * z2 - y2 * z1; } return Math.abs(s) / 2 / 1e6; };
  const gables = [
    { id: 'W', name: 'Западный фронтон', x0: 0, x1: T, th: T, outer: true, poly: gProfile(0, H) },
    { id: 'XW', name: 'Внутренний фронтон (стена кухни)', x0: c.XWm, x1: c.XWp, th: c.XWp - c.XWm, outer: false, poly: gProfile(c.Tp, c.Bo) },
    { id: 'E', name: 'Восточный фронтон', x0: W - T, x1: W, th: T, outer: true, poly: gProfile(0, H) }
  ];
  for (const g of gables) { g.area = areaYZ(g.poly); g.v = g.area * g.th / 1000; g.hMax = zb(yR) - R.gap - zTop; }
  // дверца на чердак — в восточном фронтоне, над утеплителем; решётка проветривания малого чердака над котельной — в западном
  const door = { gable: 'E', w: 600, h: 800, y0: yR - 300, y1: yR + 300, z0: zJT + R.ins - R.joist.h + 100 };
  // верх дверцы и перемычки — по швам рядов фронтона: иначе над и под перемычкой остаются полосы блока по 40–70 мм
  const gRowTop = k => zTop + MS.M1 + k * (MS.H + MS.J) + MS.H;
  { let k = 0; while (gRowTop(k + 1) <= door.z0 + door.h + 1) k++; door.z1 = gRowTop(k); door.h = door.z1 - door.z0; }
  // над дверцей — пятка конькового прогона: её груз 2ПБ под кладку не держат. Перемычка — монолитная, В15, одним бетоном
  // с пяткой: от верха дверцы до низа пятки, опирание по 250, низ 2 Ø12, верх 2 Ø10, хомуты Ø6. Ширина — как у пятки,
  // T − 100: по бокам — пластины блока 50 мм, несъёмная опалубка. Сечение по всей длине — низкое, h = от верха дверцы до
  // низа пятки; пятка сверху — только посередине, на 400 мм, и в расчёт сечения не входит. Защитный слой 30 мм — до
  // наружной грани хомута, поэтому до оси нижних стержней a = 30 + Ø6 + Ø12/2 = 42 мм, h0 = h − a. Шаг хомутов — не
  // больше 0,75·h0 и не больше 100 (СП 63, п. 10.3.13), вниз до 10 мм
  { const pE = pads.find(p => p.id === door.gable && p.y0 < door.y1 && p.y1 > door.y0);
    const cov = 30, bot = [2, 12], top = [2, 10], stD = 6, a = cov + stD + bot[1] / 2;
    let z1 = pE ? pE.z0 : door.z1 + 140; { let k = 0; while (gRowTop(k) < z1 - 1) k++; z1 = Math.min(gRowTop(k), pE ? pE.z1 : 1e9); }
    const z0 = door.z1, h0 = z1 - z0 - a;
    door.lint = { x0: pE ? pE.x0 : W - T + 50, x1: pE ? pE.x1 : W - 50, y0: door.y0 - 250, y1: door.y1 + 250, z0, z1, h: z1 - z0, pad: !!pE,
      padY: pE ? [pE.y0, pE.y1] : null, bot, top, cover: cov, a, h0, st: [stD, Math.max(50, Math.min(100, Math.floor(0.75 * h0 / 10) * 10))] }; }
  // решётки проветривания во фронтонах — как можно выше: верх на 150 мм ниже кладки фронтона у дальнего от конька края
  // над котельной чердак низкий: решётка — у стенки свода, верх на 100 мм ниже кладки
  const grille = (gable, y, w, h, note, gap = 150, zMin = 0) => {
    const yf = Math.abs(y - w / 2 - yR) > Math.abs(y + w / 2 - yR) ? y - w / 2 : y + w / 2, z1 = zb(yf) - R.gap - gap;
    // низ решётки — на шов ряда: без полос блока под ней; вверх — если до ската остаётся ≥ 50 мм, иначе вниз
    const z = z1 - h, rb = k => gRowTop(k) - MS.H; let k = 0; while (rb(k + 1) <= z + 0.5) k++;
    let zz = rb(k + 1) - z <= gap - 50 ? rb(k + 1) : rb(k);
    // решётка целиком выше утеплителя перекрытия: иначе вата закроет её низ
    // по порядку: низ на шве; верх на шве; иначе — у утеплителя, но так, чтобы под решёткой и над ней не осталось полос блока тоньше 100 мм
    if (zMin && zz < zMin) {
      const zHi = z1 + gap - 50 - h, js = []; for (let q = 0; rb(q) <= zHi + h + 2 * MS.H; q++) js.push(rb(q));
      const strip = v => { const lo = Math.max(...js.filter(j => j <= v + 0.5), -1e9), up = Math.min(...js.filter(j => j >= v + h - 0.5), 1e9); return [v - lo, up - (v + h)].every(d => d < 0.5 || d >= 100 || d > 1e6); };
      const cand = [...js.filter(j => j >= zMin && j <= zHi), ...js.map(j => j - h).filter(v => v >= zMin && v <= zHi)].filter(strip).sort((m, n) => m - n);
      if (cand.length) zz = cand[0];
      else { let v = Math.ceil(zMin / 5) * 5; while (v <= zHi && !strip(v)) v += 5; zz = Math.min(v, Math.floor(zHi)); }
    }
    return { gable, y, z: zz, w, h, note }; };
  const grilles = [grille('W', c.BTp + 450, AV.gW[0], AV.gW[1], 'проветривание чердака над котельной', 100, zJT + R.ins - R.joist.h + 20),
    grille('E', yR + 900, AV.gE[0], AV.gE[1], 'проветривание чердака'), grille('E', yR - 900, AV.gE[0], AV.gE[1], 'проветривание чердака')];
  // холодные чердаки — основной и над котельной — проветриваются каждый сам: отверстия не меньше 1/300 горизонтальной
  // проекции кровли над ним (СП 17.13330.2017, п. 4.4), низом — перфорированный софит карниза, верхом — решётки фронтона.
  // Свободное сечение решётки с сеткой — kG от размера, софита — soffit см² на метр карниза (по паспорту изделия, не меньше)
  const atticV = (() => {
    const eaveL = (x0, x1) => (x1 - x0) / 1000;
    const vol = (id, name, x0, x1, y0, y1, eaves, gs) => {
      const A = (x1 - x0) * (y1 - y0) / 1e6, need = A / 300 * 1e4;                       // см²
      const low = eaves.reduce((s, e) => s + e * AV.soffit, 0), high = gs.reduce((s, g) => s + g.w * g.h / 100 * AV.kG, 0);
      return { id, name, A, need, low, high, total: low + high, ok: low + high >= need - 1e-6 && low >= need * 0.4 && high >= need * 0.4, eaves, gs };
    };
    return [vol('main', 'Чердак над комнатами', c.XWp, W + R.over, -R.eave, H + R.eave, [eaveL(c.XWp, W + R.over), eaveL(c.XWp, W + R.over)], grilles.filter(g => g.gable === 'E')),
      vol('boiler', 'Чердак над котельной', -R.over, c.XWm, c.BTp, H + R.eave, [eaveL(-R.over, c.XWm)], grilles.filter(g => g.gable === 'W'))];
  })();

  // свод кухни: отделка по стропилам от северной стены до перегородки котельной; над котельной — стенка до ската
  const kx0 = c.Lp, kx1 = c.XWm, ky0 = c.Tp, ky1 = c.BTm;
  const above = (ya, yb, h0) => {             // площадь части стены над отметкой h0 под отделкой свода, м²
    let s = 0; const n = 200, dy = (yb - ya) / n;
    for (let i = 0; i < n; i++) { const y = ya + (i + 0.5) * dy; s += Math.max(0, zIn(y) - h0) * dy; }
    return s / 1e6;
  };
  const HM = ENV.h * 1000;
  const vault = {
    x0: kx0, x1: kx1, y0: ky0, y1: ky1,
    area: (kx1 - kx0) * (ky1 - ky0) / 1e6 / ca,                    // по скату
    plan: (kx1 - kx0) * (ky1 - ky0) / 1e6,
    gableW: above(ky0, ky1, HM),                                    // западный фронтон над потолком комнат — наружная стена
    gableXW: above(ky0, ky1, HM),                                   // внутренний фронтон над потолком комнат — к холодному чердаку
    closure: (kx1 - kx0) / 1000 * Math.max(0, zIn(ky1) - HM) / 1000, // стенка над котельной — к её чердаку
    // внутренний фронтон: вату ставят со стороны чердака над кухней — от перекрытия до стропил
    insXW: (() => { let s = 0; const n = 200, y0 = c.Tp, y1 = c.BTp, dy = (y1 - y0) / n; for (let i = 0; i < n; i++) s += Math.max(0, zb(y0 + (i + 0.5) * dy) - R.gap - zML) * dy; return s / 1e6; })(),
    hN: zIn(ky0), hRidge: zIn(yR), hS: zIn(ky1), beam: purV.z0, beamS: purS[0].z0,
    vol: 0
  };
  { let s = 0; const n = 200, dy = (ky1 - ky0) / n; for (let i = 0; i < n; i++) s += zIn(ky0 + (i + 0.5) * dy) * dy; vault.vol = s / 1e6 * (kx1 - kx0) / 1000; }
  const closure = { x0: kx0, x1: kx1, y0: c.BTm, y1: c.BTp, z0: zTop, z1: zb(c.BTp) - R.gap };

  // теплозащита: слой минваты между стропилами или балками и поперечный слой — с мостиками по дереву
  const Rpar = (d, frac) => 1 / ((1 - frac) / (d / 1000 / R.lam) + frac / (d / 1000 / 0.18));      // d — мм
  const frac = R.raft.b / R.raft.step;
  const rIns = 0.1 + Rpar(R.ins - 50, frac) + Rpar(50, frac) + 0.083 + 0.07;
  const uIns = 1 / rIns;
  const uGableIn = 1 / (0.115 + 0.05 + (c.XWp - c.XWm) / 1000 / ENV.lambda + 0.1 / R.lam + 0.083);   // 250 мм блок и 100 мм минваты со стороны чердака
  // стенка свода над котельной: каркас 50×100 через 600 с минватой 100 и снаружи — бруски 50×50 поперёк с минватой 50
  const uClosure = 1 / (0.115 + Rpar(100, 50 / 600) + Rpar(50, 50 / 600) + 0.1 + 0.083);

  // площади
  const slopeLen = (yR + R.eave) / ca, roofLen = W + 2 * R.over;
  const area = 2 * slopeLen * roofLen / 1e6;
  // обрешётка под балками перекрытия — поперёк балок, через ceilBat.step: держит пароизоляцию и утеплитель, к ней — закладные
  // натяжного потолка. Над комнатами балки идут с севера на юг — доски вдоль дома, отдельно по обе стороны продольной стены;
  // над котельной балки поперёк — доски с севера на юг, у вентблока — от его грани
  const ceilBat = (() => {
    const B = R.ceilBat, rows = [], even = (a, b) => { const n = Math.max(2, Math.ceil((b - a - B.b) / B.step - 1e-9) + 1); return Array.from({ length: n }, (_, i) => a + i * (b - a - B.b) / (n - 1)); };
    for (const [a, b] of [[c.Tp, c.LWm], [c.LWp, c.Bo]]) for (const y of even(a, b)) rows.push({ z: 'main', x0: c.XWp, x1: c.Rm, y0: y, y1: y + B.b });
    for (const x of even(c.Lp, c.XWm)) rows.push({ z: 'boiler', x0: x, x1: x + B.b, y0: x < c.VB ? c.VBB : c.BTp, y1: c.Bo });
    const len = rows.reduce((q, r) => q + Math.max(r.x1 - r.x0, r.y1 - r.y0), 0) / 1000;
    return { b: B.b, h: B.h, step: B.step, rows, len, m: Math.ceil(len * 1.08), z0: zML - B.h, z1: zML };
  })();
  const atticPlan = ((c.Rm - c.XWp) * (c.Bo - c.Tp) - (c.Rm - c.XWp) * (c.LWp - c.LWm)) / 1e6 + (c.XWm - c.Lp) * (c.Bo - c.BTp) / 1e6;
  const notch = { lift, y0: seatY, seat: seatY - R.ml.off, dV: R.ml.b * ta - lift, dN: (R.ml.b * ta - lift) * ca };
  return { a, ta, ca, yR, mlIn, mlC, notch, dist, zb, zt, zr, zIn, z, XWc, LWc, xs, sR, nR, barge, rafters, outs, rafterLen, ml, joists, boilerJ,
    purV, purS, purE, pur, posts, lezh, purEJoints, pads, gables, door, grilles, atticV, vault, closure, uIns, rIns, uGableIn, uClosure, jCut,
    slopeLen, roofLen, area, atticPlan, ceilBat, W, H, T, c, sp, nSpan, spans, tribs, sisters, pens: [] };
}

// проходы через кровлю: печь, вентвыходы, фановая труба. Высоты — по СП 7.13130 (дымоход) и СП 30.13330 (стояк)
function roofPens(rf, P) {
  const R = ROOF, cov = COVERS.prof, d = y => Math.abs(y - rf.yR);
  const zRoof = y => rf.zr(y, cov);
  const zRidge = rf.z.ridge.prof;
  const near = x => { let best = 1e9; for (const r of rf.rafters) best = Math.min(best, Math.abs(r.x - x)); return best; };
  // вентвыход ставим в середину просвета между стропилами — без обхода
  const snap = x => { const k = Math.round((x - 25) / rf.sR - 0.5); return 25 + (k + 0.5) * rf.sR; };
  const pens = [];
  // дымоход печи: не ниже 5 м от колосника; по расстоянию от конька — 0,5 м над коньком, на уровне конька или по линии 10°
  {
    const { x, y } = P.chim, dr = d(y), rOut = P.chim.out / 2;
    const byRidge = dr <= 1500 ? zRidge + 500 : dr <= 3000 ? zRidge : zRidge - (dr - 0) * Math.tan(10 * Math.PI / 180);
    // из целых элементов сэндвича (старт, трубы по 0,5 и 1 м, зонт) — ближайшая высота не ниже нужной
    const fit = t => STOVE.h + STP.start + STP.cap + Math.ceil((t - STOVE.h - STP.start - STP.cap) / 500 - 1e-9) * 500;
    const top = fit(Math.max(R.grate + 5000, byRidge));
    const over = top - zRoof(y), gapR = near(x) - R.raft.b / 2 - rOut;
    pens.push({ id: 'chim', name: 'Дымоход печи', x, y, d: P.chim.out, dr, top, over, rule: dr <= 1500 ? 'до 1,5 м от конька — на 0,5 м выше конька' : dr <= 3000 ? '1,5–3 м от конька — не ниже конька' : 'дальше 3 м от конька — не ниже линии 10° от конька',
      five: R.grate + 5000 >= byRidge, braces: over > 1500, gapR, trim: gapR < 130 });
    // где печь дала бы короткую трубу: в 1–1,5 м от конька
    const yAlt = rf.yR - 1200, topAlt = fit(Math.max(R.grate + 5000, zRidge + 500));
    pens[0].alt = { y: yAlt, top: topAlt, over: topAlt - zRoof(yAlt) };
  }
  // вентвыходы и фановая труба: 0,5 м над скатом
  const used = new Set();
  for (const p of P.vents) {
    let x = p.fixed ? p.x : snap(p.x);
    while (!p.fixed && used.has(Math.round(x))) x += rf.sR;          // каждый выход — в своём просвете
    used.add(Math.round(x));
    const gap = near(x) - R.raft.b / 2 - p.d / 2;
    pens.push(Object.assign({ id: p.id, name: p.name, x, x0: p.x, y: p.y, d: p.d, dr: d(p.y), top: zRoof(p.y) + 500, over: 500, gapR: gap, trim: gap < 30, note: p.note }, p.ex || {}));
    // отвод в чердаке идёт к выходу — с той же поправкой по шагу стропил
    const last = pens[pens.length - 1]; if (last.run) last.run = [...last.run, [x, p.y]].filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1);
  }
  rf.pens = pens;
  return pens;
}

// проверка сечений: нагрузки по СП 20.13330, дерево по СП 64.13330 (сосна 2-го сорта)
function roofCalc(rf, cov) {
  const R = ROOF, L = R.load, wd = R.wood, ca = rf.ca, st = R.raft.step / 1000;
  const self = (b, h, s) => b / 1000 * h / 1000 * wd.rho * 9.81 / 1000 / s;
  const gRaft = self(R.raft.b, R.raft.h, st);
  const gCold = cov.g + 0.02 + gRaft;                        // покрытие, контробрешётка с мембраной, стропила — по скату
  const gVault = gCold + 0.22;                                // + минвата 250, брусок, пароизоляция, потолок — в запас, как под обшивку доской
  const gCeil = 0.09 + 0.02 + 0.1 + self(R.joist.b, R.joist.h, st);
  const sN = L.mu * L.sg, sD = sN * L.gfS;
  const qh = g => (g / ca * L.gfG + sD) * st, qhn = g => (g / ca + sN) * st;     // кН/м по горизонтали на стропило
  const res = [];
  const beam = o => {
    const b = o.b, h = o.h, Wm = b * h * h / 6, I = b * h ** 3 / 12, Lm = o.L;
    const M = o.kM * o.q * Lm * Lm;                          // Н·мм
    const sig = M / Wm, f = o.kF * o.qn * Lm ** 4 / (wd.E * I) / (o.inc ? ca * ca : 1);
    const Lb = o.inc ? Lm / ca : Lm, lim = (o.cant ? 2 * Lb : Lb) / R.defl;
    const r = Object.assign({ M: M / 1e6, sig, f, lim, ok: sig <= o.R && f <= lim, use: Math.max(sig / o.R, f / lim) }, o);
    if (o.tau) { r.tauV = 1.5 * o.tau / (b * h); r.ok = r.ok && r.tauV <= wd.Rs; r.use = Math.max(r.use, r.tauV / wd.Rs); }
    res.push(r); return r;
  };
  const Lh = rf.yR - rf.mlC;
  const rc = beam({ id: 'raftC', name: 'Стропила над чердаком', sec: '50×200, шаг 590', b: R.raft.b, h: R.raft.h, L: Lh, q: qh(gCold), qn: qhn(gCold), R: wd.R, inc: true, kM: 1 / 8, kF: 5 / 384 });
  // свод: стропила на трёх опорах — Мауэрлат, боковой прогон посередине и конёк; два равных пролёта
  const lS = Lh / 2;
  const rv = beam({ id: 'raftV', name: 'Стропила свода', sec: '50×200, шаг 590, на трёх опорах', b: R.raft.b, h: R.raft.h, L: lS, q: qh(gVault), qn: qhn(gVault), R: wd.R, inc: true, kM: 1 / 8, kF: 1 / 185 });
  // стропило над печью вырезано (ред. 86): его верхняя часть опирается на ригель, ригель — на два соседних стропила.
  // В запас: кусок от ригеля до бокового прогона — простая балка, половина его груза — на ригель; у соседнего стропила к своему
  // наибольшему пролётному моменту (0,0703·q·l²) добавлен момент от этой силы как в простой балке; ригель — сила посередине
  { const ch = (rf.pens || []).find(p => p.id === 'chim');
    if (ch && ch.trim && ch.x < rf.c.XWm) {
      const yN = (ch.y < rf.yR ? ch.y : rf.H - ch.y) - rf.mlC, a1 = yN + ch.d / 2 + STP.gap + R.raft.b / 2;
      if (a1 > 0 && a1 < lS) {
        const b = R.raft.b, h = R.raft.h, Wm = b * h * h / 6, P1 = 0.5 * rv.q * (lS - a1), Lr = 2 * rf.sR - b;
        const Mn = 0.0703 * rv.q * lS * lS + P1 / 2 * a1 * (lS - a1) / lS, Mh = P1 * Lr / 4;
        const sig = Math.max(Mn, Mh) / Wm, tau = 1.5 * (P1 / 2) / (b * h);
        res.push({ id: 'trim', name: 'Стропила и ригели у дымохода', sec: `50×200: вырезанное стропило — на ригеле ${fmtR(Lr)} мм`, sig, tauV: tau, R: wd.R, P: P1 / 1000, a: a1, Lr,
          ok: sig <= wd.R && tau <= wd.Rs, use: Math.max(sig / wd.R, tau / wd.Rs), kind: 'pt' });
      }
    } }
  // стропило в запиле на Мауэрлате: остаётся h − глубина запила; там и наибольший момент консоли карниза, и опорная
  // поперечная сила — изгиб и скалывание по ослабленному сечению (над чердаком пролёт длиннее, над сводом груз больше)
  { const hN = R.raft.h - rf.notch.dN, b = R.raft.b, cant = rf.mlC + R.eave;
    const V = Math.max(rc.q * (Lh / 2 + cant), rv.q * (0.375 * lS + cant)), M = Math.max(rc.q, rv.q) * cant * cant / 2;
    const sig = M / (b * hN * hN / 6), tau = 1.5 * V * ca / (b * hN), dr = rf.notch.dN / R.raft.h;
    res.push({ id: 'notch', name: 'Стропило в запиле на Мауэрлате', sec: `50×200, запил ${Math.round(rf.notch.dN)} мм — остаётся ${Math.round(hN)}`, sig, tauV: tau, R: wd.R, dN: rf.notch.dN, hN, dr, V: V / 1000,
      ok: sig <= wd.R && tau <= wd.Rs && dr <= 1 / 3 + 1e-9, use: Math.max(sig / wd.R, tau / wd.Rs), kind: 'pt' }); }
  beam({ id: 'eave', name: 'Вынос карниза', sec: '50×200, консоль', b: R.raft.b, h: R.raft.h, L: rf.mlC + R.eave, q: qh(gCold), qn: qhn(gCold), R: wd.R, inc: true, kM: 1 / 2, kF: 1 / 8, cant: true });
  // выпуск Мауэрлата за фронтон — консоль на вынос свеса, на конце — крайнее стропило: полоса до стропила над фронтоном
  // (половина выноса) и половина ската с карнизом; груз — как у свода (в запас и для восточного фронтона)
  { const trib = (R.over + R.raft.b) / 2 / 1000, Lr = (Lh / 2 + rf.mlC + R.eave) / 1000;
    const P = (gVault / ca * L.gfG + sD) * trib * Lr, Pn = (gVault / ca + sN) * trib * Lr;          // кН
    const r = beam({ id: 'mlOut', name: 'Выпуск Мауэрлата за фронтон', sec: `${R.ml.b}×${R.ml.h}, консоль ${fmtR(R.over)}`, b: R.ml.b, h: R.ml.h, L: R.over,
      q: P * 1000 / R.over, qn: Pn * 1000 / R.over, R: wd.R, kM: 1, kF: 1 / 3, cant: true });
    r.P = P; }
  // прогоны свода: коньковый — по 0,375 пролёта стропил с двух скатов, боковой — 1,25 пролёта своего ската; к грузу от
  // стропил — свой вес бруса (Н/мм = кН/м), расчётный — с коэффициентом для постоянных
  const gPur = p => p.b / 1000 * p.h / 1000 * wd.rho * 9.81 / 1000, gPV = gPur(rf.purV), gPS = gPur(rf.purS[0]), gPE = gPur(R.purE);
  // пакет досок — как сосна 2-го сорта 13 МПа × 0,9
  const Rpur = wd.R * PUR.k;
  const qPV = 2 * 0.375 * rv.q * lS / st / 1000 + gPV * L.gfG, qPVn = 2 * 0.375 * rv.qn * lS / st / 1000 + gPV;  // Н/мм
  const LPV = (rf.c.XWm + (rf.c.XWp - rf.c.XWm) / 4) - rf.T / 2;
  const pv = beam({ id: 'purV', name: 'Коньковый прогон свода', sec: purTxt(rf.purV, rf.pur.mode), b: rf.purV.b, h: rf.purV.h, L: LPV, q: qPV, qn: qPVn, R: Rpur, kM: 1 / 8, kF: 5 / 384 });
  pv.react = qPV * LPV / 2 / 1000;                             // кН на пятку
  const qPS = 1.25 * rv.q * lS / st / 1000 + gPS * L.gfG, qPSn = 1.25 * rv.qn * lS / st / 1000 + gPS;
  const LPS = (rf.c.XWm + rf.c.XWp) / 2 - rf.T / 2;
  const ps = beam({ id: 'purS', name: 'Боковые прогоны свода', sec: purTxt(rf.purS[0], rf.pur.mode, true), b: rf.purS[0].b, h: rf.purS[0].h, L: LPS, q: qPS, qn: qPSn, R: Rpur, kM: 1 / 8, kF: 5 / 384 });
  ps.react = qPS * LPS / 2 / 1000;
  const qPE = 2 * rc.q * Lh / 2 / st / 1000 + gPE * L.gfG, qPEn = 2 * rc.qn * Lh / 2 / st / 1000 + gPE;
  // стык прогона — над стойкой на накладках: неразрезность на нём не учитываем, каждый пролёт — как простая балка (в запас)
  const pe = beam({ id: 'purE', name: 'Коньковый прогон над чердаком', sec: `150×200, пролёт до ${fmtR(rf.sp)}`, b: R.purE.b, h: R.purE.h, L: rf.sp, q: qPE, qn: qPEn, R: wd.R,
    kM: 1 / 8, kF: 5 / 384 });
  // стойка — средняя опора двухпролётного куска прогона: до 1,25 её грузовой длины; крайние опоры — как у простой балки
  const spE = rf.spans || [rf.sp], tribM = rf.tribs && rf.tribs.length ? Math.max(...rf.tribs) : rf.sp;
  const Npost = 1.25 * qPE * tribM / 1000, NeXW = 0.5 * qPE * spE[0] / 1000, NeE = 0.5 * qPE * spE[spE.length - 1] / 1000;   // кН
  // стойка: сжатие с продольным изгибом
  const hp = rf.posts.length ? rf.posts[0].z1 - rf.posts[0].z0 : 0;
  { const b = R.post.b, A = b * R.post.h, lam = hp / (0.289 * b), phi = lam <= 70 ? 1 - 0.8 * (lam / 100) ** 2 : 3000 / lam ** 2;
    const sig = Npost * 1000 / (phi * A);
    res.push({ id: 'post', name: 'Стойки', sec: `150×150, высота ${fmtR(hp)}`, N: Npost, lam, phi, sig, R: wd.Rc, ok: sig <= wd.Rc, use: sig / wd.Rc, kind: 'col' }); }
  // тройная балка под стойкой: стойка стоит прямо над ней — весь её груз на эти три доски, и вместе с ним — перекрытие
  // своей полосы (у двух добавленных досок своей полосы нет); прогиб — от того и другого по нормативным нагрузкам.
  // Стойка стоит близко к опоре, поэтому самый большой прогиб — не под ней, а ближе к середине пролёта: ищем максимум
  // суммы двух линий прогиба по всей длине балки. Изгиб — сумма наибольших моментов от стойки и перекрытия (в запас).
  // Лежень над балкой не изгибается, у него — смятие поперёк волокон под стойкой
  { const P = Npost * 1000, Pn = 1.25 * qPEn * tribM, Lj = rf.LWc - rf.mlC, aj = rf.LWc - rf.yR, nb = 3, bj = Lj - aj;
    const qjD = (gCeil * L.gfG + L.live * L.gfL) * st, qjN = (gCeil + L.live) * st;                        // Н/мм на полосу балки
    const Wm = nb * R.joist.b * R.joist.h ** 2 / 6, I = nb * R.joist.b * R.joist.h ** 3 / 12, EI = wd.E * I;
    const M = P * bj * aj / Lj + qjD * Lj * Lj / 8, sig = M / Wm, tau = 1.5 * (P * bj / Lj + qjD * Lj / 2) / (nb * R.joist.b * R.joist.h);
    // x — от Мауэрлата; стойка — в bj от него, aj — до продольной стены
    const yP = x => (x <= bj ? Pn * aj * x * (Lj * Lj - aj * aj - x * x) : Pn * bj * (Lj - x) * (2 * Lj * x - x * x - bj * bj)) / (6 * EI * Lj);
    const yQ = x => qjN * x * (Lj ** 3 - 2 * Lj * x * x + x ** 3) / (24 * EI);
    let f = 0, fx = 0;
    for (let i = 1; i < 400; i++) { const x = Lj * i / 400, y = yP(x) + yQ(x); if (y > f) { f = y; fx = x; } }
    const fUnder = yP(bj) + yQ(bj), lim = Lj / R.defl;
    res.push({ id: 'jpost', name: 'Балки под стойками (тройные)', sec: '3 × 50×200, стойка и перекрытие', M: M / 1e6, sig, tauV: tau, f, fx, fUnder, lim, R: wd.R,
      ok: sig <= wd.R && tau <= wd.Rs && f <= lim, use: Math.max(sig / wd.R, tau / wd.Rs, f / lim), kind: 'pt' });
    const sl = P / (R.post.b * R.lezh.b);
    res.push({ id: 'lezh', name: 'Лежень под стойкой — смятие', sec: '150×150 на тройной балке', sig: sl, R: wd.R90, ok: sl <= wd.R90, use: sl / wd.R90, kind: 'pt' }); }
  // балки перекрытия: пролёт север — от Мауэрлата до продольной стены (длиннее южного)
  const qj = (gCeil * L.gfG + L.live * L.gfL) * st, qjn = (gCeil + L.live) * st;
  const Ljn = rf.LWc - rf.mlC, Ljb = (rf.c.XWm - rf.c.Lp) + 100;
  beam({ id: 'joist', name: 'Балки перекрытия', sec: '50×200, шаг 590', b: R.joist.b, h: R.joist.h, L: Math.max(Ljn, Ljb), q: qj, qn: qjn, R: wd.R, kM: 1 / 8, kF: 5 / 384 });
  // ветер с пульсацией (СП 20.13330.2016, п. 11.1): w = w0·k(ze)·(1 + ζ(ze)·ν)·c, ze — верх конька, местность А (берег).
  // Отрыв карниза: шпильки Мауэрлата через 1 м и крепление каждого стропила
  const ze = (rf.z.ridge.prof - rf.z.ground) / 1000, kz = rwLin(RW.k, ze), zeta = rwLin(RW.zeta, ze);
  const wD = L.w0 * kz * (1 + zeta * RW.nu) * L.cw * L.gfW, lift = Math.max(0, wD - 0.9 * gCold);
  const studF = lift * (rf.yR + R.eave) / 1000 * 1.0;          // кН на шпильку
  const raftF = lift * st * (Lh / 2 + rf.mlC + R.eave) / 1000;  // кН на узел стропила у Мауэрлата
  const joints = frameJoints(rf, { lift, wD, kz, zeta, Lh, st, rc, rv, lS, Npost, tribM });
  { const tr = res.find(r => r.id === 'trim');
    if (tr) { const T = 4 * joints.sS, F = tr.P / 2;
      joints.rows.push({ id: 'trim', name: 'Ригель у дымохода к стропилам', how: `с каждого конца — опора бруса 50 × 200 или уголок 90 × 90: саморезы ${FJ.scr.d} × ${FJ.scr.l}, по 4 в ригель и в стропило`, F, T, ok: T >= F - 1e-9, use: F / T,
        note: 'на ригель опирается конец вырезанного стропила; гвозди в торец на срез не считаем', kind: 'calc' }); joints.ok = joints.rows.every(r => r.ok); } }
  // опоры: шпильки Мауэрлата, смятие под стропилом и на пятках, отрыв прогонов — те же нагрузки, СП 64.13330.2017 и СП 63.13330
  { const J = joints.rows, sup = (id, name, how, F, T, note) => J.push({ id, name, how, F, T, ok: T >= F - 1e-9, use: F / T, note, kind: 'calc', grp: 'sup' });
    const S = FJ.stud, Rb = S.eta * S.Rbt, wash = (d, w) => (w * w - Math.PI * (d / 2 + 1) ** 2) * wd.R90w / 1000;
    const tSteel = S.As12 * S.Ry / 1000, tBond = Rb * Math.PI * 12 * S.emb / 1000, tWash = wash(12, S.wash);
    sup('stud', 'Мауэрлат к верхнему поясу — отрыв', `шпилька М12 через 1 м, в пояс на ${S.emb} мм с загибом 50, под гайкой шайба ${S.wash} × ${S.wash} × 5`, studF, Math.min(tSteel, tBond, tWash),
      `держит меньшее из трёх: сталь ${(tSteel).toFixed(1).replace('.', ',')} кН, сцепление с бетоном В20 ${tBond.toFixed(1).replace('.', ',')}, смятие бруса под шайбой ${tWash.toFixed(1).replace('.', ',')}`);
    const nt = res.find(r => r.id === 'notch'), seatA = R.raft.b * rf.notch.seat;
    sup('seat', 'Стропило на Мауэрлате — смятие', `опорная площадка в запиле ${R.raft.b} × ${Math.round(rf.notch.seat)} мм`, nt.V, seatA * wd.R90 / 1000, `брус мнётся поперёк волокон: ${wd.R90} МПа на площадке`);
    const padW = k => Math.min(...rf.pads.filter(p => k.includes(p.pur)).map(p => p.x1 - p.x0));
    sup('padV', 'Коньковый прогон на пятке — смятие', `пакет ${rf.purV.b} мм на пятке ${padW(['V'])} мм по длине, по гидроизолу`, pv.react, rf.purV.b * padW(['V']) * wd.R90 / 1000, 'доски мнутся поперёк волокон; бетон пятки и кладка под ней — в «Кладке»');
    sup('padS', 'Боковой прогон на пятке — смятие', `пакет ${rf.purS[0].b} мм на пятке ${padW(['SN', 'SS'])} мм по длине, по гидроизолу`, ps.react, rf.purS[0].b * padW(['SN', 'SS']) * wd.R90 / 1000, 'самый нагруженный прогон свода');
    const upS = Math.max(0, lift * 1.25 * lS / ca / 1000 - 0.9 * gPS) * LPS / 2 / 1000, upV = Math.max(0, lift * 2 * 0.375 * lS / ca / 1000 - 0.9 * gPV) * LPV / 2 / 1000;
    const k1 = v => v.toFixed(1).replace('.', ',');
    const t16 = 2 * Math.min(S.As16 * S.Ry / 1000, Rb * Math.PI * 16 * S.emb16 / 1000, wash(16, S.wash));
    sup('purUp', 'Прогон к пятке — отрыв ветром', `две шпильки М16 в пятке на ${S.emb16} мм, шайбы ${S.wash} × ${S.wash} × 5`, Math.max(upS, upV), t16, `вес кровли гасит отрыв не весь: подъём на пятку ${k1(Math.max(upS, upV))} кН`);
    joints.ok = J.every(r => r.ok); }
  // крепёж покрытия — пиковый отсос (п. 11.2): w = w0·k(ze)·(1 + ζ(ze))·cp, у краёв и в середине ската. Выдёргивание —
  // СП 64.13330.2017: гвоздь T = 0,3·π·d·l, шуруп и саморез T = 1,0·π·d·l (МПа × мм² = Н), l — заделка в дерево
  const wPk = cp => L.w0 * kz * (1 + zeta) * cp * L.gfW;
  const Tn = (d, l) => RW.Rn * Math.PI * d * l / 1000, Ts = (d, l) => RW.Rs * Math.PI * d * l / 1000;      // кН
  const rowsM = 1000 / RW.batS;
  const zone = (id, name, cp) => {
    const w = wPk(cp), scrN = (id === 'edge' ? RW.scr.perE : RW.scr.perM) * rowsM, aB = RW.batS / 1000 * st;
    return { id, name, cp, w,
      scr: { n: scrN, F: w / scrN, T: Ts(RW.scr.d, RW.scr.l1) },
      bat: { F: w * aB, nails: RW.bat.nails * Tn(RW.bat.d, RW.bat.l1), screw: Ts(RW.bat.screwD, RW.bat.screwL1) },
      cb: { F: w * st, nails: Tn(RW.cb.nailD, RW.cb.nailL1) * 1000 / RW.cb.nailS, screws: Ts(RW.cb.screwD, RW.cb.screwL1) * 1000 / RW.cb.screwS } };
  };
  const clad = [zone('edge', `у карнизов, торцов и конька — полоса ${fmtR(RW.edge)} мм`, RW.cpEdge), zone('mid', 'середина ската', RW.cpMid)];
  // снегозадержатель над стеной держит снег всего ската выше него: сдвигающая сила по скату на метр карниза
  const sgL = (rf.yR - rf.mlC) / 1000, sgQ = L.sg * RW.snowMu * L.gfS * sgL * Math.sin(rf.a);
  const snowG = { L: sgL, q: sgQ, per: [0.6, 0.8, 1.1].map(s => ({ s, F: sgQ * s })) };
  // водосток: на трубу — четверть горизонтальной проекции кровли; расход 5-минутного дождя q5 = 4ⁿ·q20 (скатная кровля)
  const Fp = rf.roofLen * (rf.yR + R.eave) / 1e6 / 2, q5 = RW.rain.q20 * 4 ** RW.rain.n;
  const gut = { F: Fp, q5, Q: Fp * q5 / 1e4, cap: RW.pipe, ok: Fp <= RW.pipe };
  // фронтон из блока на ветер: полоса у конька — консоль от пояса (прогоны в гнёздах её ещё и держат — в запас не учтены);
  // растяжение от изгиба минус сжатие своим весом против растяжения кладки при изгибе
  const gWb = rf.gables.find(g => g.id === 'W'), hG = gWb.hMax / 1000, tG = gWb.th / 1000;
  const wG = L.w0 * kz * (1 + zeta * RW.nu) * 1.0 * L.gfW, MG = wG * hG * hG / 2;
  const sigM = MG / (tG * tG / 6) / 1000, sigN = 0.9 * RW.gBlock * hG / 1000;
  const gab = { h: hG, t: tG, w: wG, M: MG, sigM, sigN, net: sigM - sigN, R: RW.Rtb, ok: sigM - sigN <= RW.Rtb, use: Math.max(0, sigM - sigN) / RW.Rtb };
  // теплозащита: норма для покрытий и чердачных перекрытий, СП 50.13330 табл. 3
  const gsop = (20 - CLIMATE.tAvg) * CLIMATE.days;
  const rNormRoof = 0.0005 * gsop + 2.2, rNormCeil = 0.00045 * gsop + 1.9;
  const ok = res.every(r => r.ok);
  return { res, ok, gCold, gVault, gCeil, sN, sD, qPV, qPS, qPE, LPV, LPS, Npost, NeXW, NeE, gPur: { V: gPV, S: gPS, E: gPE }, wD, lift, studF, raftF, joints, kz, zeta, ze, clad, snowG, gut, gab, rNormRoof, rNormCeil, r: rf.rIns, gsop, worst: res.reduce((m, r) => (r.use > m.use ? r : m), res[0]) };
}

// узлы каркаса кровли: усилие и крепёж — СП 64.13330.2017, нагельные соединения (табл. 20): на один шов гвоздя или самореза
// — смятие 0,35·c·d в более толстом и 0,8·a·d в более тонком элементе, изгиб 2,5·d² + 0,01·a² ≤ 4·d² (кН; a, c, d — см);
// выдёргивание самореза — 1,0·π·d·l (МПа × мм²). Саморезы через стальной уголок или пластину считаем как гвозди в дерево —
// в запас (сталь не мнётся). Отрыв ветром — тот же, что для шпилек Мауэрлата: ветер с пульсацией минус 0,9 веса кровли
const FJ = { scr: { d: 5, l: 40, l1: 35 }, nail: { d: 4, l: 100 }, plate: 2,
  // шпильки в бетоне: класс 5.8 (Ry 210 МПа, СП 16 табл. Г.5), площадь нетто резьбы М12 и М16; сцепление — Rbond = η·Rbt, бетон В20
  // Rbt = 0,9 МПа, резьба как гладкий стержень η = 1,5 (СП 63, п. 10.3.24, в запас); заделка; шайба квадратная, сторона, мм
  stud: { As12: 84.3, As16: 157, Ry: 210, eta: 1.5, Rbt: 0.9, emb: 200, emb16: 120, wash: 50 } };
const tNail = (d, a, c) => { const D = d / 10, A = a / 10, C = c / 10; return Math.min(0.35 * C * D, 0.8 * A * D, Math.min(2.5 * D * D + 0.01 * A * A, 4 * D * D)); };   // кН на шов
function frameJoints(rf, o) {
  const R = ROOF, out = [], sS = tNail(FJ.scr.d, FJ.scr.l1, FJ.scr.l1), sW = RW.Rs * Math.PI * FJ.scr.d * FJ.scr.l1 / 1000, ca = rf.ca;
  const add = (id, name, how, F, T, note, kind = 'calc') => out.push({ id, name, how, F, T, ok: T >= F - 1e-9, use: F / T, note, kind });
  const scr = `саморезы ${FJ.scr.d} × ${FJ.scr.l}`;
  // стропило у конька: отрыв — половина пролёта ската над чердаком; уголок на каждую ногу: 4 самореза в стропило (срез)
  // и 4 в верх прогона (выдёргивание)
  { const F = o.lift * o.st * o.Lh / 2 / 1000 / ca, T = Math.min(4 * sS, 4 * sW);
    add('ridge', 'Стропило к коньковому прогону', `уголок 90 × 90 на каждую ногу: ${scr}, по 4 в стропило и в прогон`, F, T, 'пару ног над прогоном — встык, накладка 25 × 100 с двух сторон на 4 гвоздях: держит пару в линию, груз идёт через уголки'); }
  // у Мауэрлата — то же: отрыв ветром узла стропила
  { const F = o.lift * o.st * (o.Lh / 2 + rf.mlC + R.eave) / 1000, T = Math.min(4 * sS, 4 * sW);
    add('ml', 'Стропило к Мауэрлату и боковому прогону', `уголок 90 × 90 на каждую ногу: ${scr}, по 4 в стропило и в брус`, F, T, 'тот же уголок — на боковой прогон свода'); }
  // вставка свеса: отрыв пиковым ветром у края — полоса свеса фронтона на шаг вставок по скату; в запас вся — на вставки,
  // без выпусков Мауэрлата и прогонов. На каждый конец — половина
  { const sOut = (rf.yR + R.eave - 800) / 3 / ca, wE = R.load.w0 * o.kz * (1 + o.zeta) * RW.cpEdge * R.load.gfW, bOut = (R.over + R.raft.b / 2) / 1000;
    const F = Math.max(0, wE - 0.9 * 0.19) * bOut * sOut / 1000 / 2, T = 4 * sS;
    add('out', 'Вставка свеса к стропилам', `с каждого конца — уголок 90 × 90: ${scr}, по 4 во вставку и в стропило`, F, T, 'гвозди в торец вставки на срез не считаем — только чтобы собрать'); }
  // стойка: отрыв конькового прогона над чердаком — половина ската с двух сторон на грузовую длину стойки, минус вес прогона
  { const gE = R.purE.b / 1000 * R.purE.h / 1000 * R.wood.rho * 9.81 / 1000, up = o.lift * o.Lh / 1000 / ca - 0.9 * gE;           // кН/м прогона
    const F = Math.max(0, up * 1.25 * o.tribM / 1000), n = Math.max(4, 2 * Math.ceil(F / sS / FJ.plate / 2 - 1e-9)), T = FJ.plate * n * sS;
    add('post', 'Стойка к прогону и к лежню, лежень к тройной балке', `пластина с двух сторон в каждом узле: ${scr}, по ${n} в каждую деталь`, F, T, 'сжатие стойка передаёт торцом — пластины держат отрыв ветром'); }
  // тройная балка на Мауэрлате: её доля отрыва стойки — по рычагу; две опоры бруса или уголка с двух сторон
  { const up = o.lift * o.Lh / 1000 / ca * 1.25 * o.tribM / 1000, Lj = rf.LWc - rf.mlC, aj = rf.LWc - rf.yR, F = Math.max(0, up) * Math.max(aj, Lj - aj) / Lj;
    const n = Math.max(4, 2 * Math.ceil(F / sS / 2 / 2 - 1e-9)), T = 2 * n * sS;
    add('jtrip', 'Тройная балка к Мауэрлату', `пластина или уголок с двух сторон на каждом конце: ${scr}, по ${n} в балку и в брус`, F, T, 'стойка стоит близко к продольной стене — почти весь отрыв приходит на тот конец'); }
  // стропило и балка рядом на Мауэрлате: по расчётной схеме распора нет — конёк держит прогон на стойках. Распор появился бы
  // без прогона: пара стропил с балкой — треугольник, H = q·l / (2·tg α). Гвозди 4 × 100 через две доски по 50 — их держат
  { const H = o.rc.q * o.Lh / (2 * rf.ta) / 1000, t = tNail(FJ.nail.d, 50, 50), n = 6;
    add('rj', 'Стропило к балке перекрытия', `гвозди ${FJ.nail.d} × ${FJ.nail.l}, ${n} шт. в два ряда, вразбежку`, 0, n * t, `связь конструктивная: распора нет, пока стоит коньковый прогон на стойках. Без прогона распор был бы ${H.toFixed(1).replace('.', ',')} кН — ${n} гвоздей держат ${(n * t).toFixed(1).replace('.', ',')}: прогон и стойки обязательны`, 'constr'); o.H = H; }
  // бобышки: на них только верх перегородки от сдвига — груза с кровли нет
  add('gb', 'Бобышка между балками', `гвозди ${FJ.nail.d} × ${FJ.nail.l} через балку в торец бобышки, по 2 с каждой стороны`, 0, 2 * tNail(FJ.nail.d, 50, 50), 'груза с кровли нет: держат верх перегородки ГКЛ от сдвига', 'constr');
  return { rows: out, sS, sW, ok: out.every(r => r.ok) };
}

// ---------- раскрой пиломатериала ----------
// Детали — по модели кровли; доски — ходовых длин 6, 4 и 3 м. На торцах доски — по 10 мм на опиловку, на пропил — 4 мм.
// Стыкуют только там, где можно: Мауэрлат — в полдерева с нахлёстом 300 мм в любом месте пояса, лежень — на балке
// (не ближе 600 мм к стойке), коньковый прогон над чердаком — над стойкой.
const CUT = { kerf: 4, trim: 20, lap: 300, stock: [6000, 4000, 3000], min: 400, nearPost: 600 };
// куски по доскам: в самую заполненную доску, куда кусок ещё влезает, от длинных к коротким;
// потом каждую доску — на самую короткую длину со склада, из которой выходит её набор
function cutPack(pieces, stock) {
  const S = stock.slice().sort((a, b) => b - a), cap = S[0] - CUT.trim, boards = [];
  for (const p of pieces.slice().sort((a, b) => b.len - a.len || (a.el < b.el ? -1 : a.el > b.el ? 1 : 0))) {
    let best = null, rem = Infinity;
    for (const b of boards) { const r = cap - b.used - CUT.kerf - p.len; if (r > -0.5 && r < rem) { best = b; rem = r; } }
    if (!best) boards.push(best = { used: -CUT.kerf, cuts: [] });
    best.used += CUT.kerf + p.len; best.cuts.push(p);
  }
  for (const b of boards) { b.L = S.filter(L => L - CUT.trim >= b.used - 0.5).pop(); b.waste = Math.max(0, b.L - CUT.trim - b.used); }
  return boards;
}
// варианты нарезки длинного элемента: стыки в разрешённых местах или целые доски с нахлёстом и остаток
function cutRunOpts(run, stock) {
  const S = [...new Set(stock)].sort((a, b) => b - a).map(L => L - CUT.trim), cap = S[0], len = run.x1 - run.x0, out = [];
  if (len <= cap) return [{ parts: [len], joints: [] }];
  if (run.at) {
    const pts = run.at.filter(x => x > run.x0 + CUT.min && x < run.x1 - CUT.min).sort((a, b) => a - b);
    const rec = (i, cur) => {
      const last = cur.length ? cur[cur.length - 1] : run.x0;
      if (run.x1 - last <= cap) { const xs = [run.x0, ...cur, run.x1]; out.push({ parts: xs.slice(1).map((x, j) => x - xs[j]), joints: cur.slice() }); }
      if (cur.length >= 3) return;
      for (let j = i; j < pts.length && pts[j] - last <= cap; j++) { cur.push(pts[j]); rec(j + 1, cur); cur.pop(); }
    };
    rec(0, []);
    const kMin = Math.min(...out.map(o => o.joints.length));
    return out.filter(o => o.joints.length <= kMin + 1);
  }
  for (let n = Math.ceil((len - run.lap) / (cap - run.lap) - 1e-9); !out.length && n < 8; n++) {
    const tot = len + (n - 1) * run.lap;
    const rec = (k, from, acc) => {
      if (k === n - 1) {
        const r = tot - acc.reduce((q, v) => q + v, 0);
        if (r < CUT.min || r > cap + 0.5) return;
        const parts = [...acc, r], joints = [];
        let x = run.x0;
        for (let j = 0; j < parts.length - 1; j++) { x += parts[j] - run.lap; joints.push(x + run.lap / 2); }
        out.push({ parts, joints });
        return;
      }
      for (let j = from; j < S.length; j++) rec(k + 1, j, [...acc, S[j]]);
    };
    rec(0, 0, []);
  }
  return out;
}
// одно сечение: перебор вариантов стыков, лучший — меньше всего доски по длине, потом меньше досок и стыков
function cutSection(sec, stock) {
  const opts = sec.runs.map(r => cutRunOpts(r, stock));
  const total = opts.reduce((q, o) => q * o.length, 1);
  let best = null;
  for (let c = 0; c < total; c++) {
    let t = c;
    const pick = opts.map(o => { const i = t % o.length; t = Math.floor(t / o.length); return o[i]; });
    const pieces = sec.pieces.slice();
    pick.forEach((o, i) => o.parts.forEach((len, j) => pieces.push({ name: sec.runs[i].name, short: sec.runs[i].short + (o.parts.length > 1 ? ` ${j + 1}/${o.parts.length}` : ''), len: Math.round(len), el: sec.runs[i].id, part: j })));
    const boards = cutPack(pieces, stock);
    const cost = boards.reduce((q, b) => q + b.L, 0) + boards.length + pick.reduce((q, o) => q + o.joints.length, 0) * 50;
    if (!best || cost < best.cost) best = { cost, boards, pick };
  }
  return best;
}
const SHORT_CUT = { raft: 'стропило', jN: 'балка С', jS: 'балка Ю', jB: 'балка кот.', out: 'вынос', post: 'стойка', hdr: 'ригель' };
function roofCut(rf, cov, stock = CUT.stock) {
  const R = ROOF, up = v => Math.ceil(v / 5 - 1e-6) * 5, P = (el, name, short, len, n) => Array.from({ length: n }, () => ({ el, name, short, len }));
  const jN = rf.joists.filter(j => j.side === 'N'), jS = rf.joists.filter(j => j.side === 'S');
  const lenR = up(rf.rafterLen + R.raft.h * rf.ta), lenOut = up(rf.outs[0].x1 - rf.outs[0].x0);
  const lenN = up(jN[0].y1 - jN[0].y0), lenS = up(jS[0].y1 - jS[0].y0), lenB = up(rf.boilerJ[0].x1 - rf.boilerJ[0].x0 - 10);
  const nSis = 2 * rf.posts.length, hp = rf.posts.length ? up(rf.posts[0].z1 - rf.posts[0].z0) : 0;
  const jx = jN.map(j => j.x);
  // ригели у дымохода: между двумя соседними стропилами в обход трубы (ред. 86 — раньше в раскрое их не было)
  const chim = (rf.pens || []).find(p => p.id === 'chim'), lenHdr = chim && chim.trim ? up(2 * rf.sR - R.raft.b) : 0;
  const defs = [
    { id: 'b50x200', name: 'Доска 50×200', b: 50, h: 200, use: 'стропила, балки, вставки свесов',
      items: [
        { el: 'raft', name: 'Стропило', len: lenR, n: rf.rafters.length * 2, note: `${rf.rafters.length} пар; по скату ${fmtR(rf.rafterLen)} и вертикальные запилы у конька и карниза +${fmtR(R.raft.h * rf.ta)}` },
        { el: 'jN', name: 'Балка перекрытия северная', len: lenN, n: jN.length + nSis, note: `${jN.length} шт и ещё ${nSis} — по две к балке под каждой стойкой, во всю длину: тройная балка 150 мм` },
        { el: 'jS', name: 'Балка перекрытия южная', len: lenS, n: jS.length, note: 'от оси продольной стены до южного Мауэрлата; с северной — встык на Мауэрлате, на накладке' },
        { el: 'jB', name: 'Балка над котельной', len: lenB, n: rf.boilerJ.length, note: 'с западной стены на стену XW, в опорах бруса — минус 10 мм на зазоры' },
        { el: 'out', name: 'Вставка свеса фронтона', len: lenOut, n: rf.outs.length, note: 'между крайним стропилом и стропилом над фронтоном, по 4 на скат каждого фронтона' },
        ...(lenHdr ? [{ el: 'hdr', name: 'Ригель у дымохода', len: lenHdr, n: 2, note: 'между соседними стропилами над печью: на них — концы вырезанного стропила' }] : [])
      ], runs: [] },
    { id: 'b150x200', name: 'Брус 150×200', b: 150, h: 200, use: 'Мауэрлат, прогон над чердаком',
      items: [],
      runs: [
        ...rf.ml.map(m => ({ id: 'ml' + m.id, name: m.id === 'N' ? 'Мауэрлат северный' : m.id === 'S' ? 'Мауэрлат южный' : 'Мауэрлат по продольной стене', short: m.id === 'LW' ? 'Мауэрлат прод.' : `Мауэрлат ${m.id === 'N' ? 'сев.' : 'юж.'}`, x0: m.x0, x1: m.x1, lap: CUT.lap, from: m.id === 'LW' ? 'от стены кухни' : `от торца западного выпуска (${fmtR(R.over)} за фасад)` })),
        { id: 'purE', name: 'Коньковый прогон над чердаком', short: 'прогон', x0: rf.purE.x0, x1: rf.purE.x1, at: rf.posts.map(p => p.x), from: 'от оси стены кухни' }
      ] },
    { id: 'b150x150', name: 'Брус 150×150', b: 150, h: 150, use: 'лежень, стойки',
      items: hp ? [{ el: 'post', name: 'Стойка', len: hp, n: rf.posts.length, note: 'от лежня до прогона, над тройными балками' }] : [],
      runs: [{ id: 'lezh', name: 'Лежень', short: 'лежень', x0: rf.lezh.x0, x1: rf.lezh.x1, at: jx.filter(x => rf.posts.every(p => Math.abs(p.x - x) >= CUT.nearPost)), from: 'от стены кухни' }] }
  ];
  const secs = defs.map(d => {
    const pieces = d.items.flatMap(it => P(it.el, it.name, SHORT_CUT[it.el] || it.name, it.len, it.n));
    const best = cutSection({ pieces, runs: d.runs }, stock);
    const groups = [];
    for (const b of best.boards) {
      const key = b.L + '|' + b.cuts.map(c => `${c.short}:${c.len}`).join(',');
      const g = groups.find(q => q.key === key);
      if (g) g.n++; else groups.push({ key, L: b.L, cuts: b.cuts, waste: b.waste, used: b.used, n: 1 });
    }
    const order = [...new Set(best.boards.map(b => b.L))].sort((a, b) => b - a).map(L => ({ L, n: best.boards.filter(b => b.L === L).length }));
    const runs = d.runs.map((r, i) => ({ ...r, len: r.x1 - r.x0, parts: best.pick[i].parts.map(Math.round), joints: best.pick[i].joints }));
    const items = [...d.items, ...runs.map(r => ({ el: r.id, name: r.name, len: r.len, n: 1, parts: r.parts }))];
    const lenAll = best.boards.reduce((q, b) => q + b.L, 0);
    const need = best.boards.reduce((q, b) => q + b.used, 0);
    return { id: d.id, name: d.name, b: d.b, h: d.h, use: d.use, boards: best.boards, groups, order, runs, items, len: lenAll, need,
      v: d.b * d.h * lenAll / 1e9, waste: 1 - need / lenAll };
  });
  // погонаж — стыкуется на опорах, режется по месту: запас 5 % на подрезку
  const lenCB = rf.rafters.length * 2 * rf.slopeLen / 1000, lenX = (rf.vault.area + rf.atticPlan) / (R.raft.step / 1000) + 3 * (rf.closure.x1 - rf.closure.x0) / 1000;
  const lin = [{ name: 'Брусок — контробрешётка', b: 50, h: 50, m: Math.ceil(lenCB * 1.05), note: 'вдоль стропил, стыки на них' },
    { name: 'Брусок поперечного слоя утеплителя', b: 50, h: 50, m: Math.ceil(lenX * 1.05), note: 'свод и перекрытие — поперёк, шаг 590; стенка над котельной — снаружи, поперёк через 600' }];
  if (cov.id === 'prof') { const rows2 = Math.ceil(rf.slopeLen / 350) + 1, lenB2 = 2 * rows2 * rf.roofLen / 1000; lin.push({ name: 'Обрешётка под профнастил', b: 25, h: 100, m: Math.ceil(lenB2 * 1.05), note: `${rows2} рядов на скат` }); }
  // стенка свода над котельной: каркас 50×100 — две обвязки и стойки через 600, от обвязки 100×150 над перегородкой ГКЛ
  // до бокового прогона
  { const cl = rf.closure, pS = rf.purS.find(p => p.y0 < cl.y1 && p.y1 > cl.y0), zT = pS ? Math.min(cl.z1, pS.z0 - MS.gap) : cl.z1, hF = zT - (rf.z.ml + 150);
    if (hF > 150) { const len = cl.x1 - cl.x0, nS = Math.max(2, Math.ceil((len - 50) / 600) + 1), m = (2 * len + nS * (hF - 100)) / 1000;
      lin.push({ name: 'Брусок — каркас стенки свода над котельной', b: 50, h: 100, m: Math.ceil(m * 1.1), note: `обвязки и ${nS} стоек через 600, до бокового прогона` }); } }
  const fascia = 2 * rf.roofLen / 1000 + 4 * rf.slopeLen / 1000;
  lin.push({ name: 'Лобовая доска', b: 25, h: 140, m: Math.ceil(fascia * 1.05), note: 'карнизы и фронтоны' });
  // подшивка карниза горизонтальным коробом: брусок вдоль стены и от торца каждого стропила к стене; на фронтонных свесах
  // софит крепят прямо к нижним граням стропил — бруски не нужны
  { const nX = new Set(rf.rafters.map(r => Math.round(r.x))).size, mS = (2 * rf.roofLen + nX * 2 * (R.eave + 100)) / 1000;
    lin.push({ name: 'Брусок — каркас подшивки карниза', b: 40, h: 50, m: Math.ceil(mS * 1.05), note: `вдоль стен и ${nX * 2} коротких — от стропил к стене` }); }
  // ходовой мостик по чердаку: от дверцы во фронтоне к выходам вентиляции и распаечным коробкам — по балкам поверх ваты
  lin.push({ name: 'Доска — ходовой мостик по чердаку', b: 40, h: 150, m: Math.ceil(((rf.W || 13000) - rf.c.XWp + 4000) / 1000 * 1.05), note: 'по балкам над утеплителем: к вентиляции, коробкам и фановой трубе' });
  if (rf.ceilBat) lin.push({ name: 'Доска — обрешётка под балками перекрытия', b: rf.ceilBat.h, h: rf.ceilBat.b, m: rf.ceilBat.m, note: `${rf.ceilBat.rows.length} рядов поперёк балок через ${rf.ceilBat.step}: держит пароизоляцию и утеплитель, к ней — закладные натяжного потолка` });
  for (const l of lin) { l.v = l.b * l.h * l.m / 1e6; l.n6 = Math.ceil(l.m / 6); }
  const v = secs.reduce((q, s) => q + s.v, 0), vLin = lin.reduce((q, l) => q + l.v, 0);
  return { secs, lin, v, vLin, vAll: v + vLin, stock: stock.slice() };
}

// ведомость материалов кровли и перекрытия
function roofMaterials(rf, cov) {
  const R = ROOF, rows = [], add = (grp, name, qty, unit, note = '') => rows.push({ grp, name, qty, unit, note });
  const m = v => v / 1000;
  const W = rf.W, H = rf.H, c = rf.c;
  const nR = rf.rafters.length * 2, nJ = rf.joists.length, nPairsPost = rf.posts.length;
  // древесина: детали — по раскрою досок (лучшая из длин 6, 4 и 3 м), погонаж — по метрам
  const cut = roofCut(rf, cov), cut6 = roofCut(rf, cov, [6000]), cutAny = roofCut(rf, cov, [6000, 5000, 4500, 4000, 3000]), lenCB = nR * rf.slopeLen / 1000;
  // для сравнения — «по доске на деталь», как считали раньше
  const simple = [[50, 200, nR + 6 + nJ + 2 * nPairsPost + rf.boilerJ.length], [150, 200, Math.ceil(2 * W / 5800) + Math.ceil((c.Rm - c.XWp) / 5800) + 2],
    [150, 150, 2 + Math.ceil(rf.posts.reduce((s, p) => s + p.z1 - p.z0, 0) / 6000)]];
  const vSimple = simple.reduce((s, [b, h, n]) => s + b * h * 6000 * n / 1e9, 0) + cut.vLin;
  const wood = [];
  for (const sc of cut.secs) for (const o of sc.order) wood.push({ name: sc.name, b: sc.b, h: sc.h, len: o.L, n: o.n, note: sc.use, v: sc.b * sc.h * o.L * o.n / 1e9 });
  for (const l of cut.lin) wood.push({ name: l.name, b: l.b, h: l.h, len: 1000, n: l.m, note: l.note, v: l.v });
  const lenPV = rf.purV.x1 - rf.purV.x0, lenPS = rf.purS[0].x1 - rf.purS[0].x0;
  const nPB = rf.purV.n + rf.purS.length * rf.purS[0].n;
  // пакет досок: доски целые по 6 м; гвозди — на каждую пришиваемую доску два ряда через 300 в шахматном порядке,
  // у пакета из четырёх — ещё стяжные шпильки М12 через 600
  const vPurB = nPB * PUR.t * rf.purS[0].h * PUR.len / 1e9;
  const nailsPur = [[rf.purV, lenPV], ...rf.purS.map(p => [p, lenPS])].reduce((s, [p, l]) => s + (p.n - 1) * 2 * (Math.ceil(l / PUR.nail.s) + 1), 0);
  const boltsPur = [[rf.purV, lenPV], ...rf.purS.map(p => [p, lenPS])].reduce((s, [p, l]) => s + (p.n >= 4 ? Math.ceil(l / PUR.bolt) + 1 : 0), 0);
  const vWood = cut.vAll;
  {
    add('Дерево', `Доска ${PUR.t}×${rf.purS[0].h}×${PUR.len} камерной сушки, нестроганая — прогоны свода`, nPB, 'шт', `коньковый — ${rf.purV.n}, боковые — по ${rf.purS[0].n}; ${vPurB.toFixed(2).replace('.', ',')} м³, без стыков`);
    add('Метизы', `Гвозди ${PUR.nail.d}×${PUR.nail.l} — пакеты прогонов`, Math.ceil(nailsPur * PUR.nail.kg * 1.1), 'кг', `${nailsPur} шт: два ряда через ${PUR.nail.s} в шахматном порядке на каждую доску`);
    if (boltsPur) add('Метизы', 'Шпилька М12 стяжная — пакеты прогонов', boltsPur, 'шт', `длиной ${4 * PUR.t + 40} мм, через ${PUR.bolt} мм, с шайбами`);
  }
  for (const sc of cut.secs) for (const o of sc.order) add('Дерево', `${sc.name}×${o.L}`, o.n, 'шт', o.L < 6000 ? `${sc.use}: под остатки по раскрою` : `${sc.use} — по раскрою`);
  for (const l of cut.lin) add('Дерево', `${l.name} ${l.b}×${l.h}`, l.m, 'м', l.note);
  add('Дерево', 'Всего пиломатериала (без досок прогонов свода)', +vWood.toFixed(1), 'м³', 'естественной влажности, антисептированного');
  // покрытие
  const A = rf.area, eaves = 2 * rf.roofLen / 1000, edges = 4 * rf.slopeLen / 1000, ridge = rf.roofLen / 1000;
  { const per = Math.ceil(rf.roofLen / 1000 + 1e-9);
    add('Покрытие', `Профнастил С21 0,5 мм, Пурал, лист ${fmtR(Math.ceil(rf.slopeLen / 50) * 50 + 100)}`, 2 * per, 'лист', `${fmtR(A)} м² кровли, полезная ширина 1 м; у моря — покрытие Пурал или полиэстер по цинку не меньше 275 г/м², срезы подкрасить`);
    add('Покрытие', 'Саморезы кровельные с шайбой 4,8 × 35', Math.ceil(A * 8 / 250) * 250, 'шт', 'в среднем 8 на м²: у краёв — в каждую волну, в середине — через волну');
    add('Покрытие', 'Конёк с вентилируемым уплотнителем', Math.ceil(ridge / 1.9), 'шт', 'по 2 м с нахлёстом: через уплотнитель выходит вентзазор; покрытие — как у листа');
    add('Покрытие', 'Лента-сетка вентиляционная — карниз', Math.ceil(eaves * 1.05), 'м', 'металлическая перфорированная: закрывает вентзазор от птиц, ос и мышей — пластиковую грызут');
    add('Покрытие', 'Уплотнитель профильный нижний — карниз', Math.ceil(eaves * 1.05), 'м', 'по форме волны С21 под листы над карнизом: в волнах не вьют гнёзда птицы и осы'); }
  add('Покрытие', 'Карнизная планка', Math.ceil(eaves / 1.9), 'шт', 'по 2 м, покрытие — как у листа');
  add('Покрытие', 'Торцевая (ветровая) планка', Math.ceil(edges / 1.9), 'шт', 'по 2 м, покрытие — как у листа');
  add('Покрытие', 'Капельник', Math.ceil(eaves / 1.9), 'шт', 'под мембрану на карнизе');
  add('Покрытие', 'Ветрозащитная мембрана', Math.ceil((A * 1.15 + (rf.vault.insXW + rf.vault.closure) * 1.2) / 75), 'рул', 'рулон 75 м², нахлёст 15–20 см; с ней же — фронтон кухни и стенка над котельной со стороны чердаков');
  add('Покрытие', 'Уплотнительная лента под контробрешётку', Math.ceil(lenCB * 1.05), 'м', '');
  // водосток и снег
  const nDown = 4, hDown = (rf.z.eaveB - rf.z.ground) / 1000;
  add('Водосток', 'Желоб', Math.ceil(eaves), 'м', 'по обоим карнизам');
  add('Водосток', 'Воронка', nDown, 'шт', '');
  add('Водосток', 'Труба водосточная', Math.ceil(nDown * (hDown + 0.3)), 'м', `${nDown} стояка по углам`);
  add('Водосток', 'Кронштейн желоба', Math.ceil(eaves / 0.6), 'шт', 'через 60 см');
  add('Водосток', 'Колено, слив, хомуты', nDown, 'компл', '');
  add('Водосток', 'Снегозадержатель трубчатый', Math.ceil(eaves / 3), 'шт', 'по 3 м над карнизами, над входом обязательно');
  // утепление и отделка
  const vIns = (rf.vault.area + rf.atticPlan) * R.ins / 1000 + rf.vault.insXW * 0.1 + rf.vault.closure * 0.15;
  add('Утепление', 'Минвата плитная 35–45 кг/м³', +(vIns * 1.05).toFixed(1), 'м³', `свод ${fmtN1(rf.vault.area)} м² и перекрытие ${fmtN1(rf.atticPlan)} м² по 250 мм, фронтон кухни со стороны чердака ${fmtN1(rf.vault.insXW)} м² по 100, стенка над котельной ${fmtN1(rf.vault.closure)} м² — 100 + 50`);
  add('Утепление', 'Пароизоляция с проклейкой швов', Math.ceil((rf.vault.area + rf.atticPlan + rf.vault.closure) * 1.15 / 75), 'рул', 'свод, стенка над котельной и потолки; рулон 75 м²');
  add('Утепление', 'Лента для пароизоляции', Math.ceil((rf.vault.area + rf.atticPlan) * 1.6 / 25), 'рул', 'по 25 м');
  add('Отделка', 'Натяжной потолок свода — по скатам', Math.ceil(rf.vault.area), 'м²', 'полотно ПВХ по плоскостям между прогонами, профиль по периметру и по коробам');
  { const xin = p => Math.max(0, Math.min(p.x1, rf.vault.x1) - Math.max(p.x0, rf.vault.x0)), lenB = (xin(rf.purV) + rf.purS.reduce((s, p) => s + xin(p), 0)) / 1000;
    add('Отделка', 'Короба прогонов свода', Math.ceil(lenB * 10) / 10, 'м', `3 прогона в кухне-гостиной: каркас из профиля, ГКЛ, под покраску; натяжной потолок примыкает к коробам`); }
  add('Отделка', 'Потолки комнат — натяжные', Math.ceil(rf.atticPlan), 'м²', 'полотно ПВХ на профиле по стенам, на 60 мм ниже балок; над ним — обрешётка 25 × 100 через 400 и пароизоляция');
  add('Отделка', 'Подшивка свесов', Math.ceil((eaves * (R.eave + 100) + edges * (R.over + 100)) / 1000 * 1.1), 'м²', 'с перфорацией на карнизах — продух');
  add('Отделка', 'Фанера 12 мм — ходовой настил на чердаке', Math.ceil((rf.c.Rm - rf.c.XWp) / 1000 * 0.6 * 1.1), 'м²', 'дорожка от дверцы во фронтоне');
  // метизы, бетон, проходы
  const studs = Math.ceil(2 * W / 1000) + 2 + Math.ceil((c.Rm - c.XWp) / 1000) + 1;
  add('Метизы', 'Шпилька М12 с гайкой и шайбой — Мауэрлат', studs, 'шт', 'закладываются при заливке верхнего пояса, шаг 1 м');
  add('Метизы', 'Шпилька М16 — пятки прогонов', rf.pads.length * 2, 'шт', 'по две, замоноличиваются в пятку');
  { // уголки и пластины — по узлам из расчёта: у каждой ноги — на Мауэрлате и у конька, над сводом — ещё на боковом прогоне; вставки свесов — с двух концов;
    // стойки, лежень и тройные балки — пластины с двух сторон
    const nV = rf.rafters.filter(r => r.kind === 'vault').length * 2, nOut = rf.outs.length * 2, nPl = rf.posts.length * 8;
    add('Метизы', 'Уголок или скоба для стропил', nR * 2 + nV + nOut + nPl, 'шт', `у каждой ноги — к Мауэрлату и к коньковому прогону: ${nR * 2}; над сводом — ещё к боковому прогону: ${nV}; вставки свесов — с двух концов: ${nOut}; пластины стоек, лежня и тройных балок, с двух сторон: ${nPl}`); }
  { const nH = (rf.pens || []).some(p => p.id === 'chim' && p.trim) ? 4 : 0;
    add('Метизы', 'Опора бруса 50×200', rf.boilerJ.length * 2 + nH, 'шт', nH ? `балки над котельной: ${rf.boilerJ.length * 2}; ригели у дымохода: ${nH}` : 'балки над котельной'); }
  add('Метизы', 'Гвозди и саморезы по дереву', Math.ceil(vWood * 6), 'кг', 'примерно 6 кг на м³');
  add('Бетон', 'Пятки под прогоны, В15', +(rf.pads.reduce((s, p) => s + (p.x1 - p.x0) * (p.y1 - p.y0) * (p.z1 - p.z0) + (p.step ? (p.step.x1 - p.step.x0) * (p.y1 - p.y0) * p.step.h : 0), 0) / 1e9 * 1.1).toFixed(2), 'м³', `${rf.pads.length} шт, сетка Ø8${rf.pads.some(p => p.step) ? '; на внутреннем фронтоне — со ступенью под прогон чердака' : ''}`);
  if (rf.door && rf.door.lint) {
    // хомуты — по сечению перемычки (ширина × высота от верха дверцы до низа пятки) с защитным слоем 30
    const dl = rf.door.lint, Lm = (dl.y1 - dl.y0) / 1000, nSt = Math.ceil((dl.y1 - dl.y0 - 60) / dl.st[1]) + 1, per = (2 * ((dl.x1 - dl.x0 - 60) + (dl.z1 - dl.z0 - 60)) + 150) / 1000;
    add('Бетон', 'Перемычка дверцы чердака, В15', +((dl.x1 - dl.x0) * (dl.y1 - dl.y0) * (dl.z1 - dl.z0) / 1e9 * 1.1).toFixed(2), 'м³', `монолитная ${dl.x1 - dl.x0} × ${Math.round(dl.z1 - dl.z0)}, одним бетоном с пяткой конькового прогона; по бокам — пластины блока 50 мм`);
    add('Арматура', 'Арматура Ø12 А500 — перемычка дверцы чердака', +(dl.bot[0] * (Lm - 0.05) * 0.888).toFixed(1), 'кг', `${dl.bot[0]} стержня снизу`);
    add('Арматура', 'Арматура Ø10 А500 — перемычка дверцы чердака', +(dl.top[0] * (Lm - 0.05) * 0.617).toFixed(1), 'кг', `${dl.top[0]} стержня сверху`);
    add('Арматура', 'Арматура Ø6 — хомуты перемычки дверцы чердака', +(nSt * per * 0.222).toFixed(1), 'кг', `${nSt} хомутов ${dl.x1 - dl.x0 - 60} × ${Math.round(dl.z1 - dl.z0 - 60)} через ${dl.st[1]}`);
  }
  add('Проходы', 'Проходной элемент для дымохода', 1, 'шт', 'с разделкой 130 мм от стропил');
  add('Проходы', 'Проходной элемент и выход вентиляции утеплённый', rf.pens.filter(p => p.id !== 'chim').length, 'шт', rf.pens.filter(p => p.id !== 'chim').map(p => p.name.toLowerCase()).join(', '));
  add('Проходы', 'Колпак с сеткой от птиц на вентвыход', rf.pens.filter(p => p.id !== 'chim').length, 'шт', 'на каналы вентблока и фановую трубу: птицы и осы не селятся в трубах');
  add('Проходы', 'Искрогаситель с сеткой на дымоход', 1, 'шт', 'вместо простого зонта: искры не летят на кровлю, птицы не садятся в трубу');
  // от грызунов: стальная сетка вдоль стены под подшивкой (полоса 0,3 м по всем свесам) и за решётками фронтонов
  { const aM = (eaves + edges) * 0.3 + rf.grilles.reduce((s, g) => s + (g.w + 100) * (g.h + 100) / 1e6, 0);
    add('Проходы', 'Сетка стальная оцинкованная, ячейка 5 мм, рулон 1 × 10 м', Math.ceil(aM * 1.15 / 10), 'рул', `≈${fmtN1(aM)} м²: полосой вдоль стены под подшивкой свесов и за решётками фронтонов — мыши и крысы не пролезут на чердак по стене`); }
  add('Водосток', 'Сетка-листоуловитель в воронку', nDown, 'шт', 'листья и гнёзда не забивают трубы');
  add('Проходы', 'Дверца на чердак 600×800 во фронтоне', 1, 'шт', 'восточный фронтон');
  // молниезащита: профнастил — естественный молниеприёмник (СО 153-34.21.122, п. 3.2.1.2), его надо только заземлить —
  // два токоотвода по диагонали дома: северо-западный — в существующий контур у западной стены, юго-восточный — в свой
  // заземлитель из двух электродов (до контура далеко)
  { const hDn = (rf.z.eaveB - rf.z.ground) / 1000 + 0.7, nW = Math.ceil(2 * (hDn + 1.5) * 1.1);
    rf.lightning = { downs: [[0, 0], [W, H]], hDn, rods: [[W + 1500, H - 600], [W + 1500, H - 3600]] };
    add('Молниезащита', 'Проволока стальная оцинкованная Ø8 — токоотводы', nW, 'м', `2 токоотвода по диагонали дома — северо-западный и юго-восточный углы: от кровли по стене до земли, ${fmtN1(hDn + 1.5)} м каждый`);
    add('Молниезащита', 'Держатель токоотвода на стену и карниз', 2 * Math.ceil(hDn + 1), 'шт', 'через 1 м по стене, 10–15 см от неё');
    add('Молниезащита', 'Зажим токоотвода к профнастилу', 2, 'шт', 'к карнизу: лист с листом и с коньком электрически соединены саморезами, отдельную сетку не надо');
    add('Молниезащита', 'Зажим проволока — полоса', 2, 'шт', 'соединение токоотвода с заземлителем в земле, на 0,3 м выше — разъём для замера');
    add('Молниезащита', 'Электрод заземления омеднённый 16 мм × 3 м — у юго-восточного токоотвода', 2, 'шт', 'в 1,5 м от восточной стены, через 3 м');
    add('Молниезащита', 'Полоса стальная оцинкованная 40×4 — к токоотводам', Math.ceil(3 + 1.5 + Math.hypot(1.5, 2.4) + 1), 'м', 'на глубине 0,7 м: юго-восточные электроды между собой и к углу; северо-западный угол — к ближнему электроду контура'); }
  // кровельная безопасность: труба на северном скате у карниза — к ней по стеновой лестнице, дальше по кровельной до мостика у трубы
  { const ch = rf.pens.find(p => p.id === 'chim');
    if (ch) {
      const lR = (ch.y + ROOF.eave - ch.d / 2 - 300) / Math.cos(ROOF.pitch * Math.PI / 180) / 1000, hW = (rf.z.eaveB - rf.z.ground) / 1000;
      rf.ladder = { x: Math.max(400, ch.x - 500), lRoof: lR, hWall: hW };
      add('Безопасность', 'Лестница стеновая с кронштейнами', 1, 'шт', `на северном фасаде под трубой, в простенке до окна ОК-06: ${fmtN1(hW)} м от земли до карниза, низ — на 0,5–0,8 м над отмосткой`);
      add('Безопасность', 'Лестница кровельная 1,8 м', Math.max(1, Math.ceil(lR / 1.8)), 'шт', `от карниза вверх по скату до трубы, ${fmtN1(lR)} м: крепится к обрешётке сквозь лист на кронштейнах с уплотнителем`);
      add('Безопасность', 'Мостик переходной 1,25 м у трубы', 1, 'шт', 'площадка с перилом на уровне трубы — для трубочиста; ставится вместе с профнастилом');
    } }
  add('Проходы', 'Решётки проветривания во фронтонах', rf.grilles.length, 'шт', `с сеткой: ${[...new Set(rf.grilles.map(g => `${g.w}×${g.h}`))].join(', ')}; над решёткой — 2 Ø8 в шов`);
  return { rows, wood, vWood, vPurB, nPB, nailsPur, boltsPur, studs, cut, cut6, cutAny, vSimple };
}
const fmtN1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

// ==FOUND START==
/* ---------- Фундамент, пол по грунту, отмостка, ливнёвка ----------
   Ленты ФБС уже стоят; по ним — армопояс высотой 300 в несъёмной опалубке ЭППС: бетонное ядро 400 × 300 (внутренний размер
   опалубки) — под стеной, на наружных лентах заподлицо с наружной гранью; стенки опалубки по 50 мм.
   Пол — по грунту между лентами: песок слоями с виброплитой, подбетонка с гидроизоляцией, ЭППС 100, стяжка с тёплым
   полом. Перегородки ГКЛ ставят потом на готовую стяжку — под ними ЭППС и стяжка сплошные. Снаружи — цоколь утеплён ЭППС 50, утеплённая
   отмостка 1 м, ливнёвка от четырёх водостоков; кольцевой дренаж — по шурфу. Крыльцо — отдельный монолит.
   Отметки — от чистого пола, мм; x — на восток, y — на юг. Нагрузки на ленты — нормативные, как для расчёта
   основания по деформациям (СП 22.13330), давление сравнивается с R по прил. Б. */
const FND = {
  belt: 300, beltCore: 400, beltT: 50, beltW: 500,   // армопояс по ФБС: высота, бетонное ядро, стенка опалубки ЭППС, ширина опалубки
  rows: 2, row: 580, joint: 20, gFbs: 23.5,           // ФБС: два ряда — как стоят; высота блока и шов; удельный вес, кН/м³
  xpsTop: 85, xps: 100, lamXps: 0.034, prep: 60,      // верх ЭППС под стяжкой; толщина; подбетонка
  // подбетонка — черновой пол без арматуры: на ней только гидроизоляция, ЭППС и стяжка, перегородки ГКЛ стоят на стяжке.
  // Подстилающему слою по норме хватило бы В7,5 (СП 29.13330); принят В15 — твёрже основание под гидроизоляцию и работу по нему
  fc: { cls: 'В15', mark: 'М200' },
  // покрытие с клеем или подложкой: керамогранит и плитка 9 + клей 6; ламинат 8 + подложка для тёплого пола 2 — стяжка в комнатах на 5 мм выше
  fin: { stone: 15, tile: 15, tech: 15, wood: 10, closet: 10 },
  rFin: { stone: 0.01, tile: 0.01, tech: 0.01, wood: 0.07, closet: 0.07 }, // его сопротивление теплопередаче
  inner: 300,                                         // грунт внутри после снятия растительного слоя — ниже верха ФБС
  fillK: 1.2,                                         // песок: на уплотнение
  blind: { w: 1000, slope: 0.02, conc: 100, xps: 50, sand: 150, edge: 50, joint: 2000 },
  plinth: { xps: 50, finish: 10 },
  storm: { d: 110, slope: 0.01, off: 500, inlet: 250, drop: 300, out: 5000 },
  drain: { d: 110, slope: 0.005, off: 800 },
  porch: { top: -50, rise: 150, tread: 300, slab: 150, xps: 50, cushion: 300, gap: 20 },
  earth: { len: 3000, step: 3000, off: 1500, depth: 700, d: 16 },
  wallG: 5.5, plaster: { out: 0.45, in: 0.2 },        // пеноблок D500 в кладке с влажностью, кН/м³; штукатурка, кПа
  gConc: 25, gSoil: 18, rSand: 300,   // песок средней крупности, уплотнённый: R под ФБС берём 300 кПа с запасом (СП 22.13330, табл. Б.2 — 400–500)
  Mt: CLIMATE.month.filter(t => t < 0).reduce((s, t) => s - t, 0)   // сумма отрицательных средних месячных — СП 131.13330.2025, табл. 7.1
};
// грунты основания: R0 — табл. Б.2 и Б.3 СП 22.13330; пучинистость; трение по боковой грани, кПа; ρ — для заземления, Ом·м
const SOILS = [
  { id: 'sandM', name: 'Песок средней крупности, средней плотности', short: 'песок средней крупности', R0: 400, k1: 0.125, k2: 0.25, d0: 0.30, heave: 0, f: 30, rho: 400 },
  { id: 'sandF', name: 'Песок мелкий, влажный, средней плотности', short: 'мелкий влажный песок', R0: 200, k1: 0.125, k2: 0.25, d0: 0.28, heave: 1, f: 30, rho: 250 },
  { id: 'sandS', name: 'Песок пылеватый, влажный, средней плотности', short: 'пылеватый влажный песок', R0: 150, k1: 0.05, k2: 0.25, d0: 0.28, heave: 2, f: 25, rho: 200 },
  { id: 'supes', name: 'Супесь пластичная (e ≈ 0,7)', short: 'пластичная супесь', R0: 200, k1: 0.05, k2: 0.2, d0: 0.28, heave: 2, f: 20, rho: 150 },
  { id: 'loam', name: 'Суглинок тугопластичный (e ≈ 0,7)', short: 'тугопластичный суглинок', R0: 220, k1: 0.05, k2: 0.2, d0: 0.23, heave: 2, f: 20, rho: 100 },
  { id: 'loamS', name: 'Суглинок мягкопластичный (e ≈ 0,8)', short: 'мягкопластичный суглинок', R0: 170, k1: 0.05, k2: 0.2, d0: 0.23, heave: 3, f: 20, rho: 80 },
  { id: 'clay', name: 'Глина тугопластичная (e ≈ 0,8)', short: 'тугопластичная глина', R0: 260, k1: 0.05, k2: 0.15, d0: 0.23, heave: 2, f: 20, rho: 60 }
];
// касательные силы пучения — Пособие к СНиП 2.02.01-83, п. 3.323: 0,6 / 0,8 / 1,0 кгс/см²
const HEAVE = [{ name: 'непучинистый', tau: 0 }, { name: 'слабопучинистый', tau: 60 }, { name: 'среднепучинистый', tau: 80 }, { name: 'сильнопучинистый', tau: 100 }];
const PADS = [{ id: 'none', name: 'Нет — блоки прямо на основании', b: 0, h: 0 }, { id: 'fl6', name: 'Подушка ФЛ 6 — 600 мм', b: 600, h: 300 },
  { id: 'fl8', name: 'Подушка ФЛ 8 — 800 мм', b: 800, h: 300 }, { id: 'sand9', name: 'Песчаная подушка 900 мм — есть на участке', b: 900, h: 300, sand: true }, { id: 'fl10', name: 'Подушка ФЛ 10 — 1000 мм', b: 1000, h: 300 },
  { id: 'fl12', name: 'Подушка ФЛ 12 — 1200 мм', b: 1200, h: 300 }];
const FLOOR_FIN_S = { stone: 'керамогранит', tile: 'плитка', tech: 'керамогранит', wood: 'ламинат', closet: 'ламинат' };
const FLOOR_FIN = { stone: 'Керамогранит на клею', tile: 'Плитка на клею по обмазочной гидроизоляции', tech: 'Керамогранит на клею, уклон к трапу',
  wood: 'Ламинат на подложке для тёплого пола', closet: 'Ламинат на подложке' };

/* Пол по грунту — СП 50.13330.2024, п. Г.7. Пол делят на зоны полосами по 2 м от внутренней грани наружных стен,
   в четвёртую — всё остальное. Сопротивление зоны — базовое по табл. Г.3 (2,1 / 3,8 / 5,2 / 7,7 м²·°C/Вт; оно для грунта
   с λ = 1,6 — его и берут, пока изысканий нет) плюс дополнительный утепляющий слой — ЭППС; стяжку и покрытие не считаем,
   в запас. Двойного счёта углов в новой методике нет: потери у края — отдельно, удельные потери в стыке пола со стеной ψ
   на периметр дома на уровне земли. Приведённое сопротивление всего пола — A / (Σ Aᵢ/Rᵢ + ψ·P).
   ψ этого узла (стена на поясе в опалубке ЭППС 50, ФБС с ЭППС 50 до отмостки, утеплённая отмостка 1 м, пол с ЭППС 100
   между лентами) в таблицах СП 230.1325800 нет — он посчитан по 2D-модели температурного поля узла: грунт λ 1,6,
   ФБС и пояс 2,04, пеноблок 0,205, ЭППС 0,034; область 20 × 20 м, сетка от 10 мм; ψ = L2D − U стены · h − Σ b/R зон.
   Главное, от чего он зависит, — насколько верх пояса ниже чистого пола: чем ближе пояс к стяжке, тем больше мостик */
const ZONES_R = [2.1, 3.8, 5.2, 7.7];
// ред. 63: пересчитано для стены 300 (при 400 было 0,167 / 0,127 / 0,097 / 0,081 / 0,073 / 0,067 / 0,063): уступ пояса 100 мм
// внутрь под полом — лишний мостик, ψ при f = 100 выросло с 0,097 до 0,135
const FLOOR_PSI = { f: [0, 50, 100, 150, 200, 300, 400], psi: [0.263, 0.244, 0.135, 0.089, 0.078, 0.072, 0.068], lamG: 1.6 };
/* Отчёт по 2D-расчёту узла (как в проекте: стена 300, пояс на f = 100 ниже чистого пола, цоколь 500): метод конечных
   объёмов на неравномерной сетке — 10 мм у узла, к краям до 400 мм; область — 20 м наружу и вниз, внутрь — до середины
   дома 4,5 м; по краям области и по срезу стены на 1 м над полом — без потока (адиабата). Внутри tв, снаружи tн, Rsi пола
   0,17, стены 0,115 + штукатурка 0,025, Rse 0,043 + 0,025. Поле — доли от (tв − tн) по клеткам 50 мм, по два знака,
   «--» — воздух; rects — материалы в окне; потоки — Вт/(м·°C) на 1 м узла: L2D — весь поток через узел, Uwh — 1 м стены
   по 1D, fz — пол по зонам Г.3 с ЭППС; ψ = L2D − Uwh − fz. tw, tf — самая холодная точка стены и пола (мм от пола или от
   стены, доля). byF — f, L2D, ψ, tw, tf для других отметок пояса */
const FLOOR_PSI_REP = {"f":100,"x0":-1500,"x1":2000,"z0":-1500,"z1":1000,"step":50,"cols":70,"rows":50,"v":"------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587384--------------------------------------------------------------------------------------------------------------------------------112943587284--------------------------------------------------------------------------------------------------------------------------------112943587284--------------------------------------------------------------------------------------------------------------------------------112843587284--------------------------------------------------------------------------------------------------------------------------------112843577284--------------------------------------------------------------------------------------------------------------------------------112842577284--------------------------------------------------------------------------------------------------------------------------------112742567183--------------------------------------------------------------------------------------------------------------------------------112741557082--------------------------------------------------------------------------------------------------------------------------------102639536781--------------------------------------------------------------------------------------------------------------------------------102537486275--------------------------------------------------------------------------------------------------------------------------------12263443526282858890939495959596969696969696969696969696979797979797979797979797------------------------------------------------------------19283237414676808589919393949495959595959595959595959696969696969696969696969696--------------------------------------------------------041527303234353738395263676869697070707171717171727272727272737373737373737474747474--------------------------------------------------------072029303133343536374040414142424243434444444545454646464747474748484849494949495050--------------------------------------------------------072229303132333435353738383839393940404141414242424343434444444545454546464646474747--------------------------------------------------------082230303132333334343637373838383939404040414142424243434344444444454545464646464747--------------------------------------------------------072230303131323333343537373738383839394040404141414242424343434444444545454546464646--------------------------------------------------------041929303031323232333435363637373838383939404040414142424243434343444444454545454646----------------------------------------------------------1629293030313132323334353636373738383839394040404141414242424343434444444445454545------------------010101010101010101010101010101010102020215282929303031323233333435353636373738383939394040414141424242424343434444444445450202020202020203020101010101010101010101010101010202020203172828292930303132323334343535363637373838393939404040414141424242434343434444444402020203030303040406070809091011111213131415151617181920212427282829293031313232333434353536363737383838393940404041414141424242434343434444030303030404040506070809101011121313141516161718192021222325262728282930303131323333343435353636373738383839393940404041414142424242434343430303040404050505060708091011111213141415161717181920212223242527272829293030313132333334343535363637373738383939394040404141414142424242434304040405050506060708090910111212131415151617181819202122232425262728282929303031323233333434353536363737373838383939394040404141414242424243040405050506060708080910101112131314151516171819192021222324252627272828293030313132323334343535353636373737383838393939404040414141414242420505060606070708080910101112121314141516171718192020212223242525262727282829293031313232333334343535363636373737383838393939404040404141414105060606070708080909101111121313141515161717181920212122232424252626272828292930303131323233333434353536363637373738383839393940404040414141060606070708080809101011121213131415151617181819202121222324242526262727282829293031313232333333343435353636363737373838383939393940404040410607070708080809101011111212131414151616171818192021212223232425252627272728282930303131323233333434343535363636373737383838383939394040404007070708080809091010111212131314151516161718181920212122232324252526262727282829293030313132323333343434353535363637373737383838393939394040070708080809091010111112121314141515161717181919202121222323242525262626272728282930303131313232333334343435353536363637373738383838393939390708080809091010111112121313141415151617171819192021212222232424252526262727282829293030313132323233333434343535353636363737373838383839393908080809090910101111121213131415151616171718191920212122222324242525262626272728282929303031313232333333343434353535363636373737373838383839080809090910101111121213131414151516161717181919202121222223232425252526262727282829293030313131323233333334343435353536363637373737383838380809090910101011111212131314141515161617181819192021212222232324242525262626272728282929303031313132323333333434343535353636363637373737383809090910101011111212131314141415151617171818191920202122222323242425252526262727282829293030303131323232333333343434353535363636363737373738090910101011111112121313141415151616171718181919202021212223232424252525262627272828282929303031313132323233333334343435353535363636373737370909101010111112121213131414151516161717181819192020212122222324242425252626262727282829292930303131313232323333333434343535353536363636373709101010111111121213131414141515161617171818191920202121222223232424252525262627272828282929303030313131323232333333343434353535353636363637","rects":[[-1500,2000,-1500,-500,"soil"],[450,2000,-700,-245,"sand"],[0,450,-1500,-400,"fbs"],[-50,0,-580,-400,"xps"],[0,400,-400,-100,"conc"],[-50,0,-400,-100,"xps"],[-100,-50,-400,-100,"xps"],[400,450,-400,-100,"xps"],[-1050,-50,-730,-580,"sand"],[-1050,-50,-580,-530,"xps"],[-1050,-50,-530,-430,"conc"],[0,300,-100,1000,"block"],[450,2000,-245,-185,"conc"],[450,2000,-185,-85,"xps"],[300,450,-100,-85,"xps"],[300,310,-85,0,"damp"],[310,2000,-85,0,"scr"]],"L2D":1.4509,"Uwh":0.5983,"Uw":0.5983,"fz":0.718,"psi":0.135,"qTop":0.5983,"N":23158,"dom":[-20000,4500,-20000,1000],"rs":[0.17,0.14,0.068],"tw":[5,0.825],"tf":[315,0.848],"byF":[[0,1.5789,0.2626,0.694,0.732],[50,1.5601,0.2438,0.803,0.737],[100,1.4509,0.1346,0.825,0.848],[150,1.4049,0.0886,0.84,0.89],[200,1.3939,0.0776,0.845,0.9],[300,1.3879,0.0716,0.849,0.905],[400,1.3842,0.0679,0.849,0.905]]};
function floorPsi(f) {
  const F = FLOOR_PSI.f, Q = FLOOR_PSI.psi, x = Math.max(F[0], Math.min(F[F.length - 1], f ?? ROOF.floor));
  for (let i = 0; i < F.length - 1; i++) if (x <= F[i + 1]) return Q[i] + (Q[i + 1] - Q[i]) * (x - F[i]) / (F[i + 1] - F[i]);
  return Q[Q.length - 1];
}
function floorRins() {
  return FND.xps / 1000 / FND.lamXps;
}
// по помещениям: площади зон, длина стыка с наружными стенами и проводимость K, Вт/°C — зоны и доля ψ·P
function floorZones(rooms, W, H, T, f) {
  const out = {}, st = 50, a = st * st / 1e6, rIns = floorRins(), kG = 1.6 / FLOOR_PSI.lamG, psi = floorPsi(f), P = 2 * (W + H) / 1000;
  const onExt = (p, q) => (Math.abs(p[0] - q[0]) < 1 && (Math.abs(p[0] - T) < 1 || Math.abs(p[0] - (W - T)) < 1)) || (Math.abs(p[1] - q[1]) < 1 && (Math.abs(p[1] - T) < 1 || Math.abs(p[1] - (H - T)) < 1));
  const ext = {};
  for (const r of rooms) {
    let e = 0;
    for (let i = 0; i < r.poly.length; i++) { const p = r.poly[i], q = r.poly[(i + 1) % r.poly.length]; if (onExt(p, q)) e += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    ext[r.id] = e / 1000;
  }
  const extSum = sum(Object.values(ext)) || 1;
  for (const r of rooms) {
    const xs = r.poly.map(p => p[0]), ys = r.poly.map(p => p[1]);
    const A = [0, 0, 0, 0];
    for (let x = Math.min(...xs) + st / 2; x < Math.max(...xs); x += st)
      for (let y = Math.min(...ys) + st / 2; y < Math.max(...ys); y += st) {
        if (!inPoly(r.poly, x, y)) continue;
        const dx = Math.min(x - T, W - T - x), dy = Math.min(y - T, H - T - y);
        A[Math.min(3, Math.floor(Math.max(0, Math.min(dx, dy)) / 2000))] += a;
      }
    const sA = sum(A) || 1;
    for (let i = 0; i < 4; i++) A[i] *= r.area / sA;            // сетка 50 мм — к точной площади помещения
    const Kz = sum(A.map((ai, i) => ai / (ZONES_R[i] * kG + rIns))), edge = ext[r.id], Kpsi = psi * P * edge / extSum;
    out[r.id] = { A, K: Kz + Kpsi, Kz, Kpsi, edge, rIns, corner: 0 };
  }
  return out;
}
// приведённое сопротивление всего пола и норма: табл. 3, графа «полов по грунту» — a·ГСОП + b, a = 0,00045, b = 1,9.
// ГСОП — по отопительному периоду (п. 5.2) и, в запас, за весь год: потери через грунт идут круглый год (п. Г.7)
function floorNorm(L, f) {
  const z = floorZones(L.rooms, L.W, L.H, L.T, f), rs = Object.values(z);
  const A = sum(L.rooms.map(r => r.area)), Kz = sum(rs.map(q => q.Kz)), psi = floorPsi(f), P = 2 * (L.W + L.H) / 1000;
  const R = A / (Kz + psi * P), R0 = A / Kz;
  const gsop = (20 - CLIMATE.tAvg) * CLIMATE.days, gsopY = (20 - CLIMATE.tYear) * 365;
  const Rtr = 0.00045 * gsop + 1.9, RtrY = 0.00045 * gsopY + 1.9;
  // при каком ψ пол ещё проходит по годовой норме
  const psiMax = (A / RtrY - Kz) / P;
  return { A, Az: [0, 1, 2, 3].map(i => sum(rs.map(q => q.A[i]))), Kz, psi, P, R, R0, gsop, gsopY, Rtr, RtrY, psiMax, ok: R >= RtrY - 1e-9, okH: R >= Rtr - 1e-9, rIns: floorRins() };
}

// нормативные погонные нагрузки на ленты от дома: стены, фронтоны, кровля со снегом, перекрытие, стойки
function stripLoads(L, rf, cv) {
  const R = ROOF, c = rf.c, W = L.W, H = L.H, T = L.T, z = rf.z, ld = R.load;
  const hM = (z.masonry - z.belt0) / 1000;
  const wallW = (th, outer) => th / 1000 * hM * FND.wallG + hM * (outer ? FND.plaster.out + FND.plaster.in : 2 * FND.plaster.in);
  const topB = outer => (outer ? (T - 100) / 1000 : 0.25) * R.belt / 1000 * FND.gConc;     // верхний пояс: (T − 100) × 250 и 250 × 250
  const Lh = (rf.yR - rf.mlC) / 1000, cE = (rf.mlC + R.eave) / 1000;
  const qR = (g, s) => g / rf.ca + s;
  const rML = (g, s) => qR(g, s) * (Lh + cE) ** 2 / (2 * Lh);              // на Мауэрлат, кН/м
  const rRg = (g, s) => qR(g, s) * (Lh * Lh - cE * cE) / (2 * Lh);         // на коньковый прогон с одного ската
  const s = cv.sN;
  const qJ = (live) => cv.gCeil + (live ? ld.live : 0);
  const Ljn = (rf.LWc - rf.mlC) / 1000, Ljs = (H - rf.mlC - rf.LWc) / 1000, Lb = (c.XWm - c.Lp) / 1000 + 0.1;
  // прогоны свода: стропила на трёх опорах — коньковому 0,375 пролёта с двух скатов, боковым — по 1,25 своего ската;
  // над чердаком — коньковый прогон, как в расчёте кровли: крайние опоры — как у простой балки (0,5 пролёта), стойка —
  // как средняя опора двухпролётного куска (1,25 грузовой длины): огибающая двух схем, в запас для каждой опоры
  const LPV = ((c.XWm + (c.XWp - c.XWm) / 4) - T / 2) / 1000, lS = Lh / 2;
  // и свой вес прогонов: конькового и двух боковых свода, конькового над чердаком (нормативный, кН/м)
  const gp = cv.gPur || { V: 0, S: 0, E: 0 };
  const qPV = sn => 2 * 0.375 * qR(cv.gVault, sn) * lS + 2 * 1.25 * qR(cv.gVault, sn) * lS + gp.V + 2 * gp.S, qPE = sn => 2 * rRg(cv.gCold, sn) + gp.E;
  const spE = (rf.spans || [rf.sp]).map(v => v / 1000), nS = spE.length, tribs = (rf.tribs || []).map(v => v / 1000);
  const kEnd = 0.5, kPost = 1.25;   void nS;
  const overW = (R.over + T / 2) / 1000;
  const padW = sn => qPV(sn) * (LPV / 2 + overW), padXW = sn => qPV(sn) * LPV / 2 + qPE(sn) * kEnd * spE[0], padE = sn => qPE(sn) * (kEnd * spE[nS - 1] + overW);
  const posts = sn => kPost * qPE(sn) * sum(tribs);
  const shareLW = (rf.LWc - rf.mlC - (rf.LWc - rf.yR)) / (rf.LWc - rf.mlC);
  const gab = id => { const g = rf.gables.find(q => q.id === id); return g.area * g.th / 1000 * FND.wallG + (g.outer ? g.area * FND.plaster.out : 0); };
  const lenLW = (c.Rm - c.XWp) / 1000, lenXW = (c.Bo - c.Tp) / 1000;
  // по каждой ленте: части нагрузки, кН/м — с полной снеговой и временной и только постоянные
  const mk = (id, name, parts) => ({ id, name, parts, N: sum(parts.map(p => p.v)), Nd: sum(parts.map(p => p.d)) });
  const P = (name, v, d = v) => ({ name, v, d });
  return [
    mk('N', 'Северная', [P('стена с верхним поясом', wallW(T, true) + topB(true)), P('кровля со снегом', Math.max(rML(cv.gVault, s), rML(cv.gCold, s)), rML(cv.gVault, 0)),
      P('чердачное перекрытие', qJ(true) * Ljn / 2, qJ(false) * Ljn / 2)]),
    mk('S', 'Южная', [P('стена с верхним поясом', wallW(T, true) + topB(true)), P('кровля со снегом', Math.max(rML(cv.gVault, s), rML(cv.gCold, s)), rML(cv.gVault, 0)),
      P('чердачное перекрытие', qJ(true) * Ljs / 2, qJ(false) * Ljs / 2)]),
    mk('W', 'Западная', [P('стена с верхним поясом', wallW(T, true) + topB(true)), P('фронтон', gab('W') / (H / 1000)),
      P('три прогона свода', padW(s) / (H / 1000), padW(0) / (H / 1000)), P('перекрытие котельной', qJ(true) * Lb / 2, qJ(false) * Lb / 2)]),
    mk('E', 'Восточная', [P('стена с верхним поясом', wallW(T, true) + topB(true)), P('фронтон', gab('E') / (H / 1000)),
      P('прогон над чердаком', padE(s) / (H / 1000), padE(0) / (H / 1000))]),
    mk('cross', 'Поперечная', [P('стена 250 с верхним поясом', wallW(c.XWp - c.XWm, false) + topB(false)), P('внутренний фронтон', gab('XW') / lenXW),
      P('прогоны свода и чердака', padXW(s) / lenXW, padXW(0) / lenXW), P('перекрытие котельной', qJ(true) * Lb / 2, qJ(false) * Lb / 2)]),
    mk('long', 'Продольная', [P('стена 250 с верхним поясом', wallW(c.LWp - c.LWm, false) + topB(false)), P('чердачное перекрытие с двух сторон', qJ(true) * (Ljn + Ljs) / 2, qJ(false) * (Ljn + Ljs) / 2),
      P('стойки конькового прогона', posts(s) * shareLW / lenLW, posts(0) * shareLW / lenLW)])
  ];
}

// крыльцо: площадка на 50 мм ниже чистого пола, ступени одинаковой высоты до земли
function porchGeo(L, g) {
  const pr = L.porch, P = FND.porch, H = L.H, ground = -g;
  const nSteps = Math.max(1, Math.round((P.top - ground) / P.rise));
  const rise = (P.top - ground) / nSteps;
  const porch = { x0: pr.x0, x1: pr.x1, y0: H, y1: pr.y1, top: P.top, nSteps, rise, tread: P.tread,
    steps: Array.from({ length: nSteps - 1 }, (_, i) => ({ y0: pr.y1 + i * P.tread, y1: pr.y1 + (i + 1) * P.tread, top: P.top - (i + 1) * rise })) };
  porch.yEnd = pr.y1 + (nSteps - 1) * P.tread;
  return porch;
}

// подбетонка ячейки: между стенками опалубки поясов (у наружных лент — от их внутренней грани)
function prepRect(c, W, H) {
  const ob = FBS.outer, ed = (v, e) => (Math.abs(v - e) < 1 ? 0 : FND.beltT);
  return { id: c.id, x0: c.x0 + ed(c.x0, ob), x1: c.x1 - ed(c.x1, W - ob), y0: c.y0 + ed(c.y0, ob), y1: c.y1 - ed(c.y1, H - ob) };
}
// объединение прямоугольников (перегородки в примыканиях заходят друг на друга): сетка по их граням, занятые клетки
function rectsGrid(rs) {
  const xs = [...new Set(rs.flatMap(r => [r.x0, r.x1]))].sort((a, b) => a - b), ys = [...new Set(rs.flatMap(r => [r.y0, r.y1]))].sort((a, b) => a - b);
  const occ = xs.slice(0, -1).map((x, i) => ys.slice(0, -1).map((y, j) => {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    return rs.some(r => cx > r.x0 && cx < r.x1 && cy > r.y0 && cy < r.y1);
  }));
  return { xs, ys, at: (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && occ[i][j] };
}
// …то же объединение прямоугольниками без наложений: занятые клетки столбца — отрезками по y, соседние столбцы
// с теми же отрезками — в один прямоугольник
function rectsUnion(rs) {
  const G = rectsGrid(rs), out = [];
  let open = [];
  for (let i = 0; i < G.xs.length - 1; i++) {
    const runs = [];
    for (let j = 0; j < G.ys.length - 1; j++) if (G.at(i, j)) {
      const r = runs[runs.length - 1];
      if (r && r[1] === G.ys[j]) r[1] = G.ys[j + 1]; else runs.push([G.ys[j], G.ys[j + 1]]);
    }
    const next = runs.map(([y0, y1]) => {
      const o = open.find(q => q.y0 === y0 && q.y1 === y1);
      if (o) { o.x1 = G.xs[i + 1]; return o; }
      return { x0: G.xs[i], x1: G.xs[i + 1], y0, y1 };
    });
    for (const o of open) if (!next.includes(o)) out.push(o);
    open = next;
  }
  return out.concat(open);
}
const rectsArea = rs => sum(rectsUnion(rs).map(r => (r.x1 - r.x0) * (r.y1 - r.y0)));
// начальные настройки фундамента — одни для 3D, режима без WebGL, листов и движка (ред. 90: дренаж выключен, как решено в ред. 70)
const FD_DEF = Object.freeze({ soil: 'loam', pad: 'sand9', inner: FND.inner, base: 'prep', drain: false });
function foundFbs(L, sec, opt) {
  const W = L.W, H = L.H, T = L.T, rf = L.sys.roof, c = rf.c;
  const o = Object.assign({}, FD_DEF, opt || {}, { base: 'prep' });   // подбетонка — решено
  const soil = SOILS.find(q => q.id === o.soil) || SOILS[4], pad = PADS.find(q => q.id === o.pad) || PADS[0];
  const f = sec.f, g = sec.g, rows = FND.rows, B = FND.blind;
  // ---- отметки ----
  const z = { floor: 0, beltTop: -f, beltBot: -f - FND.belt, ground: -g };
  z.fbsTop = z.beltBot;
  z.rowTop = r => z.fbsTop - r * (FND.row + FND.joint);
  z.rowBot = r => z.rowTop(r) - FND.row;
  z.sole = z.rowBot(rows - 1); z.base = z.sole - pad.h;
  z.xpsTop = -FND.xpsTop; z.xpsBot = z.xpsTop - FND.xps;
  z.prepBot = o.base === 'prep' ? z.xpsBot - FND.prep : z.xpsBot;
  z.inner = z.fbsTop - o.inner;
  z.blindEdge = z.ground + B.edge; z.blindWall = z.blindEdge + B.w * B.slope;
  z.blindXpsTop = z.blindWall - B.conc; z.blindXpsBot = z.blindXpsTop - B.xps; z.blindBot = z.blindXpsBot - B.sand;
  z.plinthBot = z.blindXpsBot;
  const fillT = Math.max(0, z.prepBot - z.inner);
  // ---- пирог пола по типам покрытия ----
  const pie = type => {
    const fin = FND.fin[type] ?? 15, scr = FND.xpsTop - fin;
    const rows_ = [
      { id: 'fin', t: fin, name: FLOOR_FIN[type] || 'Покрытие', short: `${(FLOOR_FIN_S[type] || 'покрытие')} — ${fin}` },
      { id: 'scr', t: scr, name: `Стяжка ЦПС М200 с фиброй — ${scr} мм; труба тёплого пола 16 мм на скобах, над трубой ${scr - 16} мм`, short: `стяжка с трубами тёплого пола — ${scr}` },
      { id: 'film', t: 0, name: 'Плёнка ПЭ 200 мкм внахлёст; демпферная лента 10 мм по наружным и несущим стенам и в их проёмах; под перегородками ГКЛ стяжка сплошная — по их осям потом нарезной шов', short: 'плёнка, демпферная лента у стен' },
      { id: 'xps', t: FND.xps, name: `ЭППС ${FND.xps} мм в два слоя по 50 вразбежку, прочность от 250 кПа`, short: `ЭППС 2 × 50 — ${FND.xps}` }
    ];
    if (o.base === 'prep') rows_.push({ id: 'wp', t: 0, name: 'Гидроизоляция самоклеящаяся в 1 слой по праймеру на водной основе — без горелки: у поясов вверх по ЭППС опалубки и на 100 мм на пояс, под отсечную', short: 'гидроизоляция самоклеящаяся, заход на пояс' }, { id: 'prep', t: FND.prep, name: `Подбетонка ${FND.fc.cls} — ${FND.prep} мм сплошной плитой, без арматуры`, short: `подбетонка ${FND.fc.cls} — ${FND.prep}` });
    rows_.push(o.base === 'prep' ? { id: 'film2', t: 0, name: 'Плёнка ПЭ 200 мкм по песку, внахлёст 200 мм — под подбетонку', short: 'плёнка по песку' } : { id: 'film2', t: 0, name: 'Плёнка ПЭ 200 мкм — пароизоляция по песку', short: 'плёнка по песку' });
    rows_.push({ id: 'sand', t: fillT, name: `Песок средней крупности — ${Math.round(fillT)} мм, слоями по 150–200 с проливкой и виброплитой, К ≥ 0,95`, short: `песок слоями — ${Math.round(fillT)}` },
      { id: 'geo', t: 0, name: 'Геотекстиль 150 г/м² по грунту после снятия растительного слоя', short: 'геотекстиль' });
    return rows_;
  };
  const types = [...new Set(L.rooms.map(r => r.floor))];
  const pies = Object.fromEntries(types.map(t => [t, pie(t)]));
  // ---- помещения: покрытие, стяжка, теплопотери пола по зонам ----
  const zones = floorZones(L.rooms, W, H, T, f), flNorm = floorNorm(L, f);
  const loss = Object.fromEntries(L.sys.heat.loss.map(q => [q.id, q]));
  const rooms = L.rooms.map(r => {
    const zn = zones[r.id], fin = FND.fin[r.floor] ?? 15, dT = loss[r.id] ? loss[r.id].ti - CLIMATE.tOut : 20 - CLIMATE.tOut;
    return { id: r.id, name: r.name, floor: r.floor, area: r.area, fin, scr: FND.xpsTop - fin, A: zn.A, corner: zn.corner, K: zn.K, Kz: zn.Kz, Kpsi: zn.Kpsi, edge: zn.edge, rIns: zn.rIns,
      q: zn.K * dT, qOld: ENV.uFloor * r.area * dT, u: zn.K / r.area };
  });
  // ---- ячейки между лентами и подсыпка ----
  const st = L.strips, ob = FBS.outer, cr = st.find(q => q.id === 'cross'), lg = st.find(q => q.id === 'long');
  const cells = [
    { id: 1, name: 'западная', x0: ob, x1: cr.x0, y0: ob, y1: H - ob },
    { id: 2, name: 'северо-восточная', x0: cr.x1, x1: W - ob, y0: ob, y1: lg.y0 },
    { id: 3, name: 'юго-восточная', x0: cr.x1, x1: W - ob, y0: lg.y1, y1: H - ob }
  ];
  for (const q of cells) { q.area = (q.x1 - q.x0) * (q.y1 - q.y0) / 1e6; q.vol = q.area * fillT / 1000; }
  const cellA = sum(cells.map(q => q.area)), fillV = sum(cells.map(q => q.vol));
  // утеплитель — там же, где подбетонка: между стенками опалубки поясов (у наружных лент — от их внутренней грани), сплошной —
  // и под перегородками ГКЛ
  const inA = (W - 2 * T) * (H - 2 * T) / 1e6;
  const prepA = sum(cells.map(q => { const p = prepRect(q, W, H); return (p.x1 - p.x0) * (p.y1 - p.y0) / 1e6; }));
  const partA = rectsArea(partWalls(L).map(w => ({ x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 }))) / 1e6;
  const xpsA = prepA;
  const roomA = sum(L.rooms.map(r => r.area));
  // проёмы межкомнатных дверей и проходов: в полигоны комнат не входят, а стяжка и покрытие там есть; покрытие — как у соседнего
  // помещения с плиткой (плитка, керамогранит, ламинат — по порядку)
  const RANK = { tile: 5, stone: 4, tech: 3, wood: 2, closet: 1 }, thr = [];
  for (const w of L.walls.filter(q => !q.outer)) for (const op of w.openings || []) {
    if (op.kind === 'win' || op.sill > 0) continue;
    const X = w.dir === 'x', th = X ? w.y1 - w.y0 : w.x1 - w.x0, m = (op.a + op.b) / 2;
    const near = [-1, 1].map(sg => (X ? [m, (w.y0 + w.y1) / 2 + sg * (th / 2 + 60)] : [(w.x0 + w.x1) / 2 + sg * (th / 2 + 60), m])).map(([x, y]) => L.rooms.find(r => inPoly(r.poly, x, y))).filter(Boolean);
    const fl = near.map(r => r.floor).sort((a, b) => (RANK[b] || 0) - (RANK[a] || 0))[0] || 'stone';
    thr.push({ id: op.id, wall: w.id, area: (op.b - op.a) * th / 1e6, floor: fl, scr: FND.xpsTop - (FND.fin[fl] ?? 15) });
  }
  const thrA = sum(thr.map(q => q.area)), finA = roomA + thrA, scrA = finA + partA;
  // стяжка — и под перегородками ГКЛ: они стоят на ней
  const scrV = sum(rooms.map(r => r.area * r.scr / 1000)) + sum(thr.map(q => q.area * q.scr / 1000)) + partA * (FND.xpsTop - FND.fin.stone) / 1000;
  // демпферная лента: по стенам, к которым подходит стяжка; у ГКЛ стяжка проходит под перегородкой — там ленты нет
  const damp = sum(roomEdges(L.rooms, L.walls).filter(e => !(e.wall && e.wall.gkl)).map(e => e.len)) / 1000;
  // ---- нагрузки на ленты, давление под подошвой, пучение ----
  const cvs = ['prof'].map(k => (rf.calc && rf.calc[k]) || roofCalc(rf, COVERS[k]));
  const cv = cvs.reduce((m, q) => (q.gCold > m.gCold ? q : m), cvs[0]);
  const bOf = id => (['cross', 'long'].includes(id) ? cr.x1 - cr.x0 : FBS.outer) / 1000;
  const d = (z.ground - z.base) / 1000;
  const Rcalc = b => {
    const kb = 1 + soil.k1 * (b - 1);
    return d <= 2 ? soil.R0 * kb * (d + 2) / 4 : soil.R0 * kb + soil.k2 * FND.gSoil * (d - 2);
  };
  const dfn = soil.d0 * Math.sqrt(FND.Mt), df = 0.5 * dfn;             // kh = 0,5: пол по грунту, +20 °C (СП 22.13330, табл. 5.2)
  const hv = HEAVE[soil.heave];
  const strips = stripLoads(L, rf, cv).map(s => {
    // песчаная подушка: нагрузка расходится в песке под 30° (не шире самой подушки), песок не держит ленту от пучения;
    // бетонная — работает как уширенная подошва, грунт на её свесах прижимает ленту
    const bF = bOf(s.id), bS = pad.b ? (pad.sand ? Math.min(pad.b / 1000, bF + 2 * pad.h / 1000 * Math.tan(Math.PI / 6)) : pad.b / 1000) : bF;
    const fbs = rows * (FND.row / 1000 * bF * FND.gFbs + FND.joint / 1000 * bF * 20);
    const belt = FND.beltCore / 1000 * FND.belt / 1000 * FND.gConc;
    const pd = pad.b ? (pad.sand ? bS * pad.h / 1000 * FND.gSoil : bS * pad.h / 1000 * 24 + (bS - bF) * (z.ground - z.sole) / 1000 * FND.gSoil) : 0;
    const pdHold = pad.sand ? 0 : pd;
    const G = fbs + belt + pd, R0 = Rcalc(bS);
    const p = (s.N + G) / bS, outer = !['cross', 'long'].includes(s.id);
    const pSand = pad.sand ? (s.N + fbs + belt) / bF : 0;
    const out = Object.assign(s, { b: bS, bF, G, fbs, belt, pd, p, R: R0, use: p / R0, ok: p <= R0 && pSand <= FND.rSand, outer, pSand });
    if (outer) {
      // касательное пучение по наружной грани в мёрзлом слое против веса и трения ниже него — у готового дома;
      // на зимовку недостроя веса дома нет: только ФБС (сейчас) и ФБС с поясом (если пояс залит, а стен нет)
      // трение — по боковым граням ниже мёрзлого слоя: у песчаной подушки только по ФБС
      const dFr = pad.sand ? (z.ground - z.sole) / 1000 : d;
      const fr = soil.f * Math.max(0, dFr - dfn), F = hv.tau * dfn, hold = (0.9 * (s.Nd + G - pd + pdHold) + fr) / 1.1;
      const holdF = (0.9 * (fbs + pdHold) + fr) / 1.1, holdB = (0.9 * (fbs + pdHold + belt) + fr) / 1.1;
      Object.assign(out, { heaveF: F, heaveHold: hold, heaveOk: F <= hold, Ndead: s.Nd + G, stage: { fbs: holdF, belt: holdB, kF: F > 0 ? holdF / F : Infinity, kB: F > 0 ? holdB / F : Infinity } });
    }
    return out;
  });
  const worst = strips.reduce((m, q) => (q.use > m.use ? q : m), strips[0]);
  // ---- крыльцо и отмостка ----
  const pr = L.porch, porch = porchGeo(L, g);
  const blindA = (W + 2 * B.w) * (H + 2 * B.w) / 1e6 - W * H / 1e6 - (pr.x1 - pr.x0) * B.w / 1e6;
  const blindL = 2 * (W + H) + 4 * B.w;              // по оси
  const blind = { w: B.w, area: blindA, len: blindL, joints: Math.ceil((blindL - (pr.x1 - pr.x0)) / B.joint) + 4,
    exc: blindA * (z.ground - z.blindBot) / 1000 };
  // ---- цоколь ----
  const per = 2 * (W + H) / 1000;
  // земля выше верха пояса (чистый пол ниже 150–200 мм над землёй) — цоколя нет: площади не уходят в минус, а проверка отсечки ниже это покажет (ред. 86)
  const plinth = { h: Math.max(0, z.beltTop - z.plinthBot), vis: z.beltTop - z.blindWall, area: per * Math.max(0, z.beltTop - z.plinthBot) / 1000, visA: (per - (pr.x1 - pr.x0) / 1000) * Math.max(0, z.beltTop - z.blindWall) / 1000, per };
  // ---- водостоки и ливнёвка ----
  const S = FND.storm, off = S.off, yOut = H / 2;
  const dx = ROOF.down;
  const downs = [{ id: 'NW', x: dx, y: 0, side: 'N' }, { id: 'NE', x: W - dx, y: 0, side: 'N' }, { id: 'SW', x: dx, y: H, side: 'S' }, { id: 'SE', x: W - dx, y: H, side: 'S' }];
  const inlets = downs.map(q => ({ id: q.id, x: q.x, y: q.side === 'N' ? -S.inlet : H + S.inlet, side: q.side }));
  const zInlet = z.blindWall - B.slope * S.inlet;
  const inv0 = zInlet - S.drop;
  const lineN = [[dx, -S.inlet], [dx, -off], [W + off, -off], [W + off, yOut]];
  const lineS = [[dx, H + S.inlet], [dx, H + off], [W + off, H + off], [W + off, yOut]];
  const plen = pts => sum(pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])));
  const lN = plen(lineN), lS = plen(lineS);
  const well = { x: W + off, y: yOut, inv: inv0 - S.slope * Math.max(lN, lS) };
  const outlet = [[W + off, yOut], [W + off + S.out, yOut]];
  const branch = 2 * (off - S.inlet);
  const storm = { downs, inlets, lines: [{ id: 'N', pts: lineN, len: lN }, { id: 'S', pts: lineS, len: lS }], branches: [[[W - dx, -S.inlet], [W - dx, -off]], [[W - dx, H + S.inlet], [W - dx, H + off]]],
    well, outlet, outInv: well.inv - S.slope * S.out, zInlet, inv0, len: lN + lS + branch + S.out, cover: z.ground - (well.inv + S.d) };
  // ---- дренаж (по шурфу) ----
  let drain = null;
  if (o.drain) {
    const D = FND.drain, dx = D.off;
    const ring = [[-dx, H / 2], [-dx, -dx], [W + dx, -dx], [W + dx, H / 2], [W + dx, H + dx], [-dx, H + dx], [-dx, H / 2]];
    const len = plen(ring), half = len / 2, inv0d = z.base, invC = inv0d - D.slope * half;
    const coll = { x: W + dx + 1500, y: H / 2 + 1500 };
    drain = { ring, len, inv0: inv0d, invC, wells: [[-dx, -dx], [W + dx, -dx], [W + dx, H + dx], [-dx, H + dx]], coll, link: [[W + dx, H / 2], [W + dx + 1500, H / 2], [coll.x, coll.y]],
      depth: (z.ground - invC) / 1000 + 0.1, exc: len / 1000 * ((z.ground - invC) / 1000 + 0.15) * 1.2 };
  }
  // ---- заземление: три электрода в ряд вдоль западной стены, у котельной ----
  const E = FND.earth, rodX = -E.off, rodY = [H - 600, H - 600 - E.step, H - 600 - 2 * E.step];
  const rRod = soil.rho / (2 * Math.PI * E.len / 1000) * (Math.log(2 * E.len / E.d) + 0.5 * Math.log((4 * (E.depth + E.len / 2) + E.len) / (4 * (E.depth + E.len / 2) - E.len)));
  const nRod = Math.max(3, Math.ceil(rRod / (30 * 0.78)));
  const lStrip = (nRod - 1) * E.step / 1000, rStrip = soil.rho / (2 * Math.PI * lStrip) * Math.log(2 * lStrip * lStrip / (0.04 * E.depth / 1000));   // полоса 40 мм: ln(2L²/(b·t)) — ред. 86, раньше без двойки (формула для круглого проводника)
  const rV = rRod / (nRod * 0.78), rH = rStrip / 0.8, rE = rV * rH / (rV + rH);
  const earth = { rods: Array.from({ length: nRod }, (_, i) => [rodX, H - 600 - i * E.step]), n: nRod, entry: [0, H - 600], R: rE, rRod, ok: rE <= 30, lStrip: lStrip + E.off / 1000 + 1 };
  // ---- проверки ----
  const checks = [];
  const add = (ok, text, short) => checks.push({ ok, text, short: short || text });
  const dd = v => v.toFixed(2).replace('.', ',');
  add(plinth.vis >= 150, `Отсечная гидроизоляция на ${Math.round(plinth.vis)} мм выше отмостки${plinth.vis >= 150 ? '' : ' — мало, нужно не меньше 150: брызги и снег'}`,
    `отсечка на ${Math.round(plinth.vis)} мм над отмосткой`);
  add(f >= 80, `Над поясом ${f} мм пола — трубы в дверных проёмах поместятся${f >= 80 ? '' : ' только при 80 мм и больше'}`, `над поясом ${f} мм пола`);
  add(worst.ok, `Давление под подошвой до ${Math.round(worst.p)} кПа при R ≈ ${Math.round(worst.R)} кПа (${soil.short})`, `давление до ${Math.round(worst.p)} кПа при R ≈ ${Math.round(worst.R)}`);
  if (pad.sand) { const ps = Math.max(...strips.map(q => q.pSand)); add(ps <= FND.rSand, `Под блоками на песке до ${Math.round(ps)} кПа при допустимых ~${FND.rSand} — песок держит; под подушкой нагрузка расходится на ${Math.round(Math.min(...strips.map(q => q.b)) * 1000)}–${Math.round(Math.max(...strips.map(q => q.b)) * 1000)} мм`, `на песке до ${Math.round(ps)} кПа`); }
  add(d >= df, `Подошва на ${dd(d)} м ниже земли, промерзание у дома ~${dd(df)} м — пучение под подошвой не грозит`, `подошва на ${dd(d)} м, промерзание ~${dd(df)} м`);
  // касательное пучение по наружным граням: раньше считалось в таблице, но в общий итог не входило
  if (hv.tau) {
    const hs = strips.filter(s => s.outer), hb = hs.filter(s => !s.heaveOk), kmin = Math.min(...hs.map(s => s.heaveHold / s.heaveF));
    add(!hb.length, hb.length ? `Касательное пучение не держат ${hb.map(s => s.name.toLowerCase()).join(', ')} ${hb.length > 1 ? 'ленты' : 'лента'}: сила до ${Math.round(Math.max(...hb.map(s => s.heaveF)))} кН/м больше удерживающей — песок в пазухах до низа промерзания, утеплённая отмостка; решение — с конструктором`
      : `Касательное пучение по наружным граням держат вес дома и трение ниже мёрзлого слоя — запас ×${String(Math.floor(kmin * 100) / 100).replace('.', ',')}`,
      hb.length ? `пучение не держат ${hb.length} ${hb.length > 1 ? 'ленты' : 'лента'}` : `касательное пучение держат с запасом ×${String(Math.floor(kmin * 100) / 100).replace('.', ',')}`);
  }
  // зимовка недостроя: тот же расчёт без веса дома — отдельная проверка, в итог готового дома не входит
  const hs0 = strips.filter(s => s.outer && s.stage);
  const winter = hv.tau && hs0.length ? { kF: Math.min(...hs0.map(s => s.stage.kF)), kB: Math.min(...hs0.map(s => s.stage.kB)), F: Math.max(...hs0.map(s => s.heaveF)) } : null;
  if (winter) winter.ok = winter.kF >= 1 && winter.kB >= 1;
  const sewTop = -SEWER.minCover + 50, elv = v => (v < 0 ? '−' : '+') + (Math.abs(v) / 1000).toFixed(3).replace('.', ',');
  add(sewTop <= z.prepBot - 50, `Трубы канализации под полом не выше ${elv(sewTop)} — над ними ${Math.round(z.prepBot - sewTop)} мм песка до ${o.base === 'prep' ? 'подбетонки' : 'утеплителя'}`,
    `канализация на ${Math.round(z.prepBot - sewTop)} мм ниже ${o.base === 'prep' ? 'подбетонки' : 'утеплителя'}`);
  // ГКЛ — на стяжке: проверка стяжки и ЭППС под самой тяжёлой перегородкой
  const G = gklPlan(L), gkl = { plan: G, floor: gklFloor(L, { o }, G) };
  return { o, soil, pad, hv, gkl, sec: Object.assign({}, sec, { rows }), z, fillT, pies, rooms, flNorm, cells, cellA, fillV, inA, prepA, partA, xpsA, roomA, thr, thrA, finA, scrA, scrV, damp, strips, worst, d, dfn, df, blind, plinth, porch, storm, drain, earth, checks, winter,
    diag: Math.hypot(W, H), W, H, T };
}

// ведомость: нулевой цикл, отмостка, ливнёвка, пол, крыльцо
function foundMaterials(fd, L) {
  const rows = [], add = (grp, name, qty, unit, note = '') => { if (qty > 0) rows.push({ grp, name, qty, unit, note }); };
  const z = fd.z, B = FND.blind, P = FND.porch, r1 = v => Math.ceil(v * 10 - 1e-9) / 10, W = fd.W, H = fd.H;
  const c1 = v => String(r1(v)).replace('.', ',');
  const per = fd.plinth.per;
  // ФБС и пояс
  add('ФБС и цоколь', 'Раствор М150 — заделка швов между блоками', Math.ceil(per * 0.3), 'меш', 'сухая смесь 40 кг; пустые вертикальные швы снаружи и сверху');
  const wpH = (fd.drain ? z.fbsTop - z.base : z.fbsTop - z.blindBot) / 1000;
  const wpA = per * (wpH + 0.3);
  add('ФБС и цоколь', 'Праймер битумный на водной основе', Math.ceil(wpA * 0.3), 'кг', 'без растворителя: рядом ЭППС пояса и цоколя');
  add('ФБС и цоколь', 'Мастика битумно-полимерная на водной основе', Math.ceil(wpA * 2), 'кг', `${c1(wpA)} м² наружных граней ФБС и пояса в два слоя${fd.drain ? ' — на всю высоту' : ' — до низа отмостки'}; по ЭППС пояса и под клей ЭППС цоколя — без растворителя`);
  add('ФБС и цоколь', 'ЭППС 50 мм на цоколь', r1(fd.plinth.area * 1.08), 'м²', `от отмостки до верха пояса, высота ${Math.round(fd.plinth.h)} мм; клей без растворителей`);
  add('ФБС и цоколь', 'Клей-пена для ЭППС', Math.ceil(fd.plinth.area / 10), 'бал', '');
  add('ФБС и цоколь', 'Дюбель тарельчатый 10×120', Math.ceil(fd.plinth.visA * 5), 'шт', 'только выше отмостки, не через гидроизоляцию');
  add('ФБС и цоколь', 'Сетка штукатурная 160 г/м² и базовый клей', r1(fd.plinth.visA * 1.15), 'м²', 'видимая часть цоколя');
  add('ФБС и цоколь', 'Цокольная штукатурка или клинкерная плитка', r1(fd.plinth.visA * 1.05), 'м²', '');
  add('ФБС и цоколь', 'Цокольный отлив', Math.ceil(per * 1.05), 'м', 'по верху утеплителя цоколя, под первый ряд кладки');
  // отмостка
  add('Отмостка', 'Разработка грунта под отмостку', r1(fd.blind.exc), 'м³', `ширина ${B.w}, глубина ~${Math.round(z.ground - z.blindBot)} мм от земли`);
  add('Отмостка', 'Геотекстиль 200 г/м²', Math.ceil(fd.blind.area * 1.15), 'м²', '');
  add('Отмостка', 'Песок', r1(fd.blind.area * B.sand / 1000 * FND.fillK), 'м³', `${B.sand} мм с уклоном ${Math.round(B.slope * 100)} % от стены, виброплита`);
  add('Отмостка', 'ЭППС 50 мм', Math.ceil(fd.blind.area * 1.05), 'м²', 'вплотную к ЭППС цоколя — Г-образно');
  add('Отмостка', 'Плёнка ПЭ 200 мкм', Math.ceil(fd.blind.area * 1.15), 'м²', 'по утеплителю под бетон');
  add('Отмостка', 'Сетка 100×100×4', Math.ceil(fd.blind.area * 1.1), 'м²', 'на фиксаторах 30–40 мм');
  add('Отмостка', 'Бетон В20 F150 W6', r1(fd.blind.area * B.conc / 1000 * 1.05), 'м³', `${B.conc} мм`);
  add('Отмостка', 'Деформационные швы', Math.ceil(fd.blind.joints * B.w / 1000 + per), 'м', `поперёк через ${B.joint / 1000} м и по углам — ${fd.blind.joints} шт; вдоль цоколя — демпфер 10 мм с герметиком`);
  // ливнёвка
  const S = FND.storm;
  add('Ливнёвка', 'Дождеприёмник 300×300 с корзиной', 4, 'шт', 'под каждым водостоком, в теле отмостки');
  { const sk = stormKit(fd), nf = re => sum(sk.items.filter(i => re.test(i.name)).map(i => i.qty));
    add('Ливнёвка', `Труба наружная ПВХ ${S.d}`, sk.m.o110 || Math.ceil(fd.storm.len / 1000 * 1.05), 'м', `уклон ${Math.round(S.slope * 100)} %, под утеплением отмостки; куски: ${sk.pipes.map(g => `${g.qty} × ${fmtL(g.l)} м`).join(', ')}`);
    add('Ливнёвка', 'Отвод 45°', nf(/^Отвод/) || 10, 'шт', 'каждый поворот — двумя отводами, чтобы прошёл трос; на врезке — один');
    add('Ливнёвка', 'Тройник 45°', nf(/^Тройник/) || 2, 'шт', 'врезка восточных дождеприёмников'); }
  add('Ливнёвка', 'Колодец-пескоуловитель Ø315–400', 1, 'шт', 'где сходятся две ветки, перед выпуском');
  add('Ливнёвка', 'Песок под трубы и в обсыпку', r1(fd.storm.len / 1000 * 0.12), 'м³', '');
  // дренаж
  if (fd.drain) {
    const dr = fd.drain;
    add('Дренаж', 'Разработка траншеи до подошвы ФБС', r1(dr.exc), 'м³', `глубина ~${dr.depth.toFixed(1).replace('.', ',')} м — вместе с откопкой под гидроизоляцию`);
    add('Дренаж', 'Труба дренажная 110 в геотекстиле', Math.ceil(dr.len / 1000 * 1.05), 'м', `уклон ${String(FND.drain.slope * 100).replace('.', ',')} % к колодцу`);
    add('Дренаж', 'Щебень гранитный 20–40', r1(dr.len / 1000 * 0.4 * 0.4 * 1.1), 'м³', 'обойма 400×400 вокруг трубы');
    add('Дренаж', 'Геотекстиль 200 г/м² — обёртка обоймы', Math.ceil(dr.len / 1000 * 1.9), 'м²', '');
    add('Дренаж', 'Колодец смотровой Ø315', 4, 'шт', 'по углам');
    add('Дренаж', 'Колодец-накопитель Ø630–1000 с дренажным насосом', 1, 'компл', 'с поплавком; сброс — шлангом в кювет, не в ливнёвку');
    add('Дренаж', 'Мембрана профилированная', Math.ceil(per * (z.fbsTop - z.base) / 1000 * 1.1), 'м²', 'по мастике на всю высоту ФБС');
    add('Дренаж', 'Песок в пазухи', r1(per * 0.5 * (z.ground - z.base) / 1000 * FND.fillK), 'м³', 'полоса 0,5 м у ФБС; дальше — местный грунт');
  }
  // заземление
  add('Заземление', 'Электрод омеднённый 16 мм × 3 м', fd.earth.n, 'шт', `в ряд через 3 м, в ${String(FND.earth.off / 1000).replace('.', ',')} м от западной стены`);
  add('Заземление', 'Полоса стальная оцинкованная 40×4', Math.ceil(fd.earth.lStrip), 'м', 'на глубине 0,7 м, ввод в котельную через цоколь');
  add('Заземление', 'Провод ПуГВ 1×16 жёлто-зелёный', 6, 'м', 'от ввода до главной заземляющей шины в щите');
  // пол
  add('Пол по грунту', 'Снять растительный слой внутри лент', r1(fd.cellA * 0.2), 'м³', 'около 200 мм — уточнить на месте');
  add('Пол по грунту', 'Геотекстиль 150 г/м²', Math.ceil(fd.cellA * 1.1), 'м²', '');
  add('Пол по грунту', 'Песок средней крупности', r1(fd.fillV * FND.fillK), 'м³', `${Math.round(fd.fillT)} мм на ${c1(fd.cellA)} м², с запасом на уплотнение`);
  if (fd.o.base === 'prep') {
    add('Пол по грунту', `Бетон ${FND.fc.cls} — подбетонка`, r1(fd.prepA * FND.prep / 1000 * 1.05), 'м³', `${FND.prep} мм по маякам, ${c1(fd.prepA)} м² между стенками опалубки поясов, без арматуры`);
    add('Пол по грунту', 'Праймер битумный на водной основе', Math.ceil(fd.prepA * 0.3), 'кг', 'растворитель разъедает ЭППС опалубки');
    add('Пол по грунту', 'Гидроизоляция самоклеящаяся', Math.ceil((fd.prepA + per * 0.3) * 1.15), 'м²', 'в 1 слой, без горелки: заход по ЭППС на пояс');
  }
  add('Пол по грунту', 'Плёнка ПЭ 200 мкм по песку', Math.ceil(fd.cellA * 1.15), 'м²', fd.o.base === 'prep' ? 'под подбетонку, внахлёст 200 мм — чтобы песок не вытянул воду из бетона' : '');
  add('Пол по грунту', 'ЭППС 50 мм', Math.ceil(fd.xpsA * 2 * 1.05), 'м²', `два слоя по ${c1(fd.xpsA)} м²: между стенками опалубки поясов, под перегородками ГКЛ — тоже`);
  add('Пол по грунту', 'Плёнка ПЭ 200 мкм по ЭППС', Math.ceil(fd.xpsA * 1.15), 'м²', '');
  add('Пол по грунту', 'Демпферная лента 10×150', Math.ceil(fd.damp * 1.05), 'м', 'по наружным и несущим стенам, у вентблока и в проёмах несущих стен');
  add('Пол по грунту', 'Стяжка ЦПС М200 с фиброй', r1(fd.scrV * 1.05), 'м³', `70–73 мм на ${c1(fd.scrA)} м²: комнаты, ${c1(fd.thrA)} м² в проёмах и ${c1(fd.partA)} м² под перегородками ГКЛ; ~${Math.ceil(fd.scrV * 1.05 * 1.9)} т сухой смеси или полусухая с машиной`);
  add('Пол по грунту', 'Нарезной шов стяжки под перегородками ГКЛ', Math.ceil(fd.gkl.plan.T.len), 'м', `на треть толщины, в ${GKL.cut} мм от оси — мимо дюбелей; до монтажа перегородок, заполнить эластичным герметиком`);
  add('Пол по грунту', 'Фибра полипропиленовая', Math.ceil(fd.scrV * 0.9), 'кг', '0,9 кг на м³');
  // покрытие пола — для сметы
  const byT = {};
  for (const r of fd.rooms) byT[r.floor] = (byT[r.floor] || 0) + r.area;
  for (const q of fd.thr) byT[q.floor] = (byT[q.floor] || 0) + q.area;
  const fa = k => (byT[k] || 0);
  add('Покрытие пола', 'Керамогранит — кухня, холл, прихожая, гардероб, котельная', r1((fa('stone') + fa('tech')) * 1.08), 'м²', 'с подрезкой');
  add('Покрытие пола', 'Плитка — санузлы', r1(fa('tile') * 1.1), 'м²', 'по площади пола с запасом 10 %; покупать по раскладке плиток — «Санузлы и кухня → Плитка», так и в смете; по обмазочной гидроизоляции с заходом на стены 300 мм');
  add('Покрытие пола', 'Ламинат для тёплого пола — три комнаты', r1((fa('wood') + fa('closet')) * 1.07), 'м²', 'класс 33, 8 мм, с маркировкой «для тёплого пола»; подложка 2 мм — тоже для тёплого пола, сопротивление пирога не больше 0,15 м²·°С/Вт');
  // крыльцо
  const pw = (fd.porch.x1 - fd.porch.x0) / 1000, pd = (fd.porch.yEnd - fd.porch.y0) / 1000;
  add('Крыльцо', 'ПГС в подушку', r1(pw * pd * 0.25 * FND.fillK), 'м³', '250 мм по геотекстилю, виброплита');
  add('Крыльцо', 'Песок внутри бортов', r1(Math.max(0, pw - 0.3) * Math.max(0, (fd.porch.y1 - fd.porch.y0) / 1000 - 0.3) * Math.max(0, (fd.porch.top - P.slab - (z.ground - 50)) / 1000) * FND.fillK), 'м³', 'послойно');
  add('Крыльцо', 'ЭППС 50 мм', Math.ceil(pw * pd * 1.05), 'м²', 'под всем крыльцом — не даёт пучить');
  const hB = (fd.porch.top - P.slab - (z.ground - 50)) / 1000, lp = (fd.porch.y1 - fd.porch.y0) / 1000;
  const vPorch = pw * lp * P.slab / 1000 + (2 * lp + pw) * 0.15 * hB + sum(fd.porch.steps.map(s => pw * (s.y1 - s.y0) / 1000 * (s.top - (z.ground - 50)) / 1000));
  add('Крыльцо', 'Бетон В20 F200 W6', r1(vPorch * 1.1), 'м³', 'плита 150 с бортами и ступени — одной заливкой');
  add('Крыльцо', 'Арматура Ø8–10 и сетка', Math.ceil(pw * pd * 8), 'кг', '');
  add('Крыльцо', 'Демпферная лента или ППЭ 20 мм', Math.ceil(pw + 0.5), 'м', 'зазор между крыльцом и домом');
  return { rows };
}

// порядок работ нулевого цикла и пола
// уровни пола: чистый пол везде на ±0,000 — без порогов; стяжка ниже на толщину покрытия с клеем или подложкой.
// Швы стяжки — в каждом дверном проёме и проходе. В котельной — воронка к трапу: уклон 1,5 %, трубы — не ближе 0,5 м.
// Внутри помещения — свой шов, если между швами больше 6 м (СП 29.13330.2011, п. 8.14): поперёк длинной стороны, в
// промежутке между петлями тёплого пола — шов пересекают только подводки, в гофре
const FLOOR_FUNNEL = { r: 1000, slope: 0.015, keep: 500 }, FLOOR_JOINT = { max: 6000 };
function floorLevels(L, fd) {
  const z = fd.z, pipe = 16;
  const rooms = L.rooms.map(r => {
    const fin = FND.fin[r.floor] != null ? FND.fin[r.floor] : 15, top = -fin, scr = top - z.xpsTop;
    return { id: r.id, name: r.name, type: r.floor, lam: r.floor === 'wood' || r.floor === 'closet', cover: FLOOR_FIN[r.floor], short: FLOOR_FIN_S[r.floor],
      fin, top, scr, over: scr - pipe, area: r.area, poly: r.poly, c: r.centroid };
  });
  let funnel = null;
  const d = L.utils.drain, br = L.rooms.find(r => r.id === 'boiler');
  if (d && br) {
    const xs = br.poly.map(p => p[0]), ys = br.poly.map(p => p[1]);
    const near = Math.min(d.x - Math.min(...xs), Math.max(...xs) - d.x, d.y - Math.min(...ys), Math.max(...ys) - d.y);
    const r = Math.min(FLOOR_FUNNEL.r, Math.floor((near - 100) / 50) * 50), drop = Math.round(r * FLOOR_FUNNEL.slope);
    funnel = { x: d.x, y: d.y, r, drop, slope: FLOOR_FUNNEL.slope, top: -(FND.fin.tech + drop), keep: FLOOR_FUNNEL.keep };
  }
  const joints = [];
  for (const w of L.walls) for (const o of w.openings || []) if (o.kind !== 'win') {
    const c = w.dir === 'x' ? (w.y0 + w.y1) / 2 : (w.x0 + w.x1) / 2;
    joints.push({ id: o.id, wall: w.id, dir: w.dir, a: o.a, b: o.b, c, outer: !!w.outer, w0: w.dir === 'x' ? w.y0 : w.x0, w1: w.dir === 'x' ? w.y1 : w.x1 });
  }
  const loops = (((L.sys.heat || {}).ufh) || {}).loops || [];
  // ГКЛ стоит на стяжке: под ней стяжку надрезают на треть до монтажа — плиты комнат разделены швом под перегородкой;
  // рез — в 45 мм от оси, под обшивкой: дюбели ПН идут по оси и в шов не попадают
  for (const P of gklSpans(L)) { const c = P.c + GKL.cut; joints.push({ id: `шов под перегородкой ${typeof msPartName === 'function' ? msPartName(L, P.w) : P.id}`, wall: P.id, dir: P.dir, a: P.s0, b: P.s1, c, cut: true, inner: false, outer: false, w0: c, w1: c }); }
  for (const r of L.rooms) {
    const xs = r.poly.map(p => p[0]), ys = r.poly.map(p => p[1]), bx = [Math.min(...xs), Math.max(...xs)], by = [Math.min(...ys), Math.max(...ys)];
    for (const ax of ['y', 'x']) {
      const [a, b] = ax === 'y' ? by : bx;
      if (b - a <= FLOOR_JOINT.max) continue;
      const ls = loops.filter(l => l.rooms.includes(r.id) && l.box).map(l => (ax === 'y' ? [l.box.y0, l.box.y1] : [l.box.x0, l.box.x1])).sort((p, q) => p[0] - q[0]);
      let best = null;
      for (let i = 0; i < ls.length - 1; i++) {
        const c = (ls[i][1] + ls[i + 1][0]) / 2;
        if (ls[i + 1][0] - ls[i][1] < 50 || c - a > FLOOR_JOINT.max || b - c > FLOOR_JOINT.max) continue;
        const sc = Math.abs(c - (a + b) / 2);
        if (!best || sc < best.sc) best = { c, sc };
      }
      const c = best ? best.c : (a + b) / 2, crossed = loops.filter(l => l.rooms.includes(r.id) && l.box && (ax === 'y' ? l.box.y0 : l.box.x0) < c && (ax === 'y' ? l.box.y1 : l.box.x1) > c).map(l => l.id);
      joints.push({ id: `шов: ${r.name.toLowerCase()}`, room: r.id, inner: true, dir: ax === 'y' ? 'x' : 'y', c, a: ax === 'y' ? bx[0] : by[0], b: ax === 'y' ? bx[1] : by[1],
        parts: [c - a, b - c], free: !crossed.length, crossed, len: b - a });
    }
  }
  return { rooms, funnel, joints, ceil: L.sys.roof.z.ceil, vault: L.sys.roof.vault.hRidge, xpsTop: z.xpsTop };
}
function foundSteps(fd) {
  const z = fd.z, F = v => (v / 1000).toFixed(3).replace('.', ',');
  const EL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + F(Math.abs(v)));
  return [
    { stage: 'Сейчас, до стен', items: [
      ['Шурф у угла до подошвы ФБС', fd.pad.b ? `Сделан: под блоками подушка ${fd.pad.b} мм, вода после дождя уходит за полдня — дренаж не нужен. Весной, после дождей, посмотреть ещё раз.` : 'Посмотреть грунт, есть ли подушка и стоит ли вода. По шурфу — выбрать грунт и подушку в «Расчёте» и решить с дренажом.'],
      ['Проверить ленты', `Диагонали ${(fd.diag / 1000).toFixed(3).replace('.', ',')} м ± 20 мм. Нивелиром — верх ФБС по углам и через 2 м. Пустые швы между блоками заделать раствором.`],
      ['Гильзы через ленты', 'Вода, кабель, выпуск канализации, лежак и водопровод через поперечную ленту — по листу «Проходы через ленты». В пояс — до заливки.'],
      ['Армопояс', `Опалубка ЭППС 1200×300, анкеры в ФБС, бетон В20. Верх — ${EL(z.beltTop)} по нивелиру ± 5 мм. Кладка — не раньше чем через 7 дней.`],
      ['Внутри лент — подготовка', 'Снять растительный слой, уложить геотекстиль. Канализация под полом: лежаки, выпуск, трап — с уклоном, выводы заглушить. Ввод воды и кабеля — в гильзах.'],
      ['Песок', `Слоями по 150–200 мм с проливкой и виброплитой до ${EL(z.prepBot)}. У труб и стен — ручной трамбовкой.`],
      ['Плёнка по песку', 'ПЭ 200 мкм внахлёст 200 мм — чтобы песок не вытянул воду из бетона.'],
      ...(fd.o.base === 'prep' ? [['Подбетонка — черновой пол', `${FND.fc.cls} (${FND.fc.mark}) ${FND.prep} мм по маякам в каждой ячейке между лентами, сплошной плитой без арматуры, верх ${EL(z.xpsBot)} ± 5 мм — от него считается весь пирог пола. Неделю под плёнкой.`]] : [])
    ] },
    { stage: 'После коробки и кровли', items: [
      ['Откопать снаружи', `Под отмостку на ~${Math.round(z.ground - z.blindBot)} мм. Мастика на ФБС и пояс, ЭППС 50 на цоколь до верха пояса.`],
      ...(fd.drain ? [['Дренаж', `Траншея до ${EL(fd.drain.invC)}, мастика и мембрана на всю высоту ФБС, труба в щебне и геотекстиле, колодцы, насос. Пазухи — песком.`]] : []),
      ['Ливнёвка и заземление', 'Дождеприёмники под водостоками, трубы с уклоном 1 % к колодцу и выпуску. Контур заземления — в той же траншее, в 1,5 м от стены.'],
      ['Отмостка', `Геотекстиль, песок 150 с уклоном, ЭППС 50, плёнка, сетка, бетон 100. Швы через 2 м, у цоколя — демпфер. Верх у стены ${EL(z.blindWall)}.`],
      ['Крыльцо', 'Отдельно от дома: подушка, ЭППС 50, плита 150 с бортами, ступени. Зазор к дому 20 мм.'],
      ['Цоколь', 'Сетка, штукатурка или плитка по видимой части, отлив по верху утеплителя.']
    ] },
    { stage: 'Пол — после кровли, окон, черновых сетей и штукатурки', items: [
      [fd.o.base === 'prep' ? 'Гидроизоляция' : 'Плёнка', fd.o.base === 'prep' ? 'По сухой подбетонке — праймер на водной основе и самоклеящийся слой, без горелки: стороны поясов закрыты ЭППС опалубки, он плавится и горит, а растворитель его разъедает. У каждого пояса — вверх по ЭППС и на 100 мм на верх пояса; сверху ляжет отсечная с напуском, к ЭППС слой прижмёт утеплитель пола.' + ' Перегородки ГКЛ ставят потом, по готовой стяжке.' : 'Плёнка 200 мкм по выровненному песку внахлёст.'],
      ['ЭППС', `Два слоя по 50 вразбежку, верх ${EL(z.xpsTop)} ± 3 мм. Сверху плёнка 200 мкм с нахлёстом 100 мм на скотче, по стенам и в дверных проёмах — демпферная лента 10 мм.`],
      ['Тёплый пол', 'Трубы по схеме на скобах, опрессовка 6 бар 24 часа. Стяжку льют, пока трубы под давлением.'],
      ['Маяки', `От репера ±0,000 лазерным нивелиром отбить по всем стенам линию +1,000 и ставить маяки через 1,2–1,5 м: верх ${EL(-FND.fin.stone)} под плитку и керамогранит, ${EL(-FND.fin.wood)} под ламинат. В котельной — воронка к трапу: уклон 1,5 %, у трапа на ~10 мм ниже.`],
      ['Стяжка', `ЦПС М200 с фиброй, полусухая: ${FND.xpsTop - FND.fin.stone}–${FND.xpsTop - FND.fin.wood} мм над ЭППС, над трубой — не меньше 45. Швы — в дверных проёмах и там, где между ними больше 6 м: в кухне-гостиной — поперёк, между петлями; по демпферной ленте. Под перегородками ГКЛ стяжка сплошная; через 2–3 суток — нарезать шов на треть толщины вдоль каждой перегородки, в ${GKL.cut} мм от её оси (по разметке с плана), потом заполнить герметиком. Неделю под плёнкой, без сквозняков и обогревателей, потом ~4 недели сохнет; тёплый пол — с 28-х суток, по 2–3 °C в день.`],
      ['Покрытие', 'Когда стяжка высохла (карбидным методом: под ламинат на тёплом полу — до 1,8 %, под плитку — до 2 %): в санузлах — обмазочная гидроизоляция, затем плитка; в комнатах — ламинат. Покрытия сходятся в проёмах заподлицо, без порогов.']
    ] }
  ];
}
// ==FOUND END==

// ==EST START==
/* ---------- Смета на весь дом ----------
   Количества — из модели: стены, кровля, фундамент и пол, сети, отделка. Цены — ориентир для Калининградской
   области на октябрь 2026 (материал с доставкой по городу, работа бригады за единицу), их правят на странице.
   «Своими силами» — только материалы; работы бригады включаются по этапам. */
const EST_STAGES = [
  { id: 'zero', name: 'Нулевой цикл', what: 'ленты, пояс, канализация под полом, песок и подбетонка' },
  { id: 'walls', name: 'Коробка', what: 'стены, перемычки, верхний пояс, фронтоны' },
  { id: 'roof', name: 'Кровля', what: 'стропила, покрытие, свесы, водосток' },
  { id: 'open', name: 'Окна и двери', what: 'окна с установкой, входная и межкомнатные двери' },
  { id: 'mep', name: 'Сети', what: 'электрика, слаботочка, вода, отопление, вентиляция' },
  { id: 'warm', name: 'Утепление и пол', what: 'минвата и пароизоляция, утеплитель пола, тёплый пол, стяжка' },
  { id: 'finish', name: 'Отделка', what: 'фасад, стены, потолки, полы, сантехника, розетки и свет' },
  { id: 'out', name: 'Снаружи', what: 'цоколь, отмостка, ливнёвка, крыльцо, заземление, очистка стоков' },
  { id: 'misc', name: 'Прочее', what: 'доставка бетона, аренда, леса, вывоз мусора, расходники' }
];
// Каталог: p — материал за единицу, w — работа бригады за единицу, ₽. have — уже есть у вас
const ESTP = {
  // бетон, арматура, сыпучие
  concB20: { name: 'Бетон В20 (М250)', unit: 'м³', p: 9000 },
  concB15: { name: 'Бетон В15 (М200)', unit: 'м³', p: 8500 },
  concOut: { name: 'Бетон В20 F150–F200 W6 — для улицы', unit: 'м³', p: 9500 },
  concPad: { name: 'Бетон В15 — пятки под прогоны', unit: 'м³', p: 5500 },
  reb12: { name: 'Арматура А500С Ø12', unit: 'кг', p: 75 },
  reb10: { name: 'Арматура А500С Ø10', unit: 'кг', p: 77 },
  reb8: { name: 'Арматура А500С Ø8', unit: 'кг', p: 80 },
  reb6: { name: 'Арматура А240 Ø6 — хомуты', unit: 'кг', p: 90 },
  wire: { name: 'Проволока вязальная', unit: 'кг', p: 260 },
  sand: { name: 'Песок средней крупности с доставкой', unit: 'м³', p: 1100 },
  pgs: { name: 'ПГС с доставкой', unit: 'м³', p: 1250 },
  gravel: { name: 'Щебень гранитный 20–40', unit: 'м³', p: 3500 },
  cement: { name: 'Цемент М500 Д0, 50 кг — для стяжки', unit: 'меш', p: 650 },
  sandScr: { name: 'Песок мытый для стяжки', unit: 'м³', p: 1300 },
  mortar40: { name: 'Сухая смесь М150, 40 кг', unit: 'меш', p: 330 },
  beltForm: { name: 'Несъёмная опалубка ЭППС 1200×300, ядро 400', unit: 'шт', p: 0, have: true, market: 750 },
  formBoard: { name: 'Доска 25 мм на опалубку верхнего пояса', unit: 'м³', p: 15000 },
  // утеплители, гидроизоляция, плёнки
  xps50: { name: 'ЭППС 50 мм (Пеноплэкс Комфорт или аналог)', unit: 'м²', p: 600 },
  xps40: { name: 'ЭППС 40 мм — перед перемычками', unit: 'м²', p: 500 },
  xps60: { name: 'ЭППС 60 мм — перед перемычками', unit: 'м²', p: 750 },
  xpsGlue: { name: 'Клей-пена для ЭППС', unit: 'бал', p: 650 },
  dowel: { name: 'Дюбель тарельчатый', unit: 'шт', p: 8 },
  mastic: { name: 'Мастика битумно-полимерная на водной основе', unit: 'кг', p: 190 },
  primer: { name: 'Праймер битумный', unit: 'кг', p: 140 },
  primerW: { name: 'Праймер битумный на водной основе — можно рядом с ЭППС', unit: 'кг', p: 180 },
  wpRoll: { name: 'Гидроизоляция рулонная под стены, рулон 10 м²', unit: 'рул', p: 1300 },
  wpM2: { name: 'Гидроизоляция наплавляемая', unit: 'м²', p: 150 },
  wpSA: { name: 'Гидроизоляция самоклеящаяся битумно-полимерная — пол по подбетонке, без горелки', unit: 'м²', p: 380 },
  film: { name: 'Плёнка ПЭ 200 мкм', unit: 'м²', p: 35 },
  geo150: { name: 'Геотекстиль 150 г/м²', unit: 'м²', p: 35 },
  geo200: { name: 'Геотекстиль 200 г/м²', unit: 'м²', p: 45 },
  memb: { name: 'Мембрана профилированная', unit: 'м²', p: 110 },
  damper: { name: 'Демпферная лента 10×150', unit: 'м', p: 25 },
  joint: { name: 'Деформационный шов: ППЭ и герметик', unit: 'м', p: 60 },
  cutJoint: { name: 'Герметик для нарезных швов стяжки', unit: 'м', p: 40 },
  mesh100: { name: 'Сетка 100×100×4', unit: 'м²', p: 120 },
  minwool: { name: 'Минвата плитная 35–45 кг/м³', unit: 'м³', p: 4300 },
  vapor: { name: 'Пароизоляция, рулон 75 м²', unit: 'рул', p: 2400 },
  vaporTape: { name: 'Лента для пароизоляции, 25 м', unit: 'рул', p: 450 },
  // стены
  block400: { name: 'Пеноблок D500 — наружные стены и фронтоны', unit: 'м³', p: 9500 },
  block250: { name: 'Пеноблок D500 600×300×250 — несущие стены', unit: 'м³', p: 9500 },
  blockDuct: { name: 'Воздуховод оцинкованный Ø125, 3 м — канал вентблока', unit: 'шт', p: 950 },
  // перегородки ГКЛ — двухслойная обшивка на каркасе 75, как Кнауф С 112
  gklSheet: { name: 'ГКЛ 12,5 мм 3000 × 1200', unit: 'лист', p: 720 },
  gklSheetW: { name: 'ГКЛВ 12,5 мм 3000 × 1200 — санузлы и котельная', unit: 'лист', p: 950 },
  gklStud: { name: 'Профиль стоечный ПС 75 × 50, 0,6 мм, 3 м', unit: 'шт', p: 560 },
  gklGuide: { name: 'Профиль направляющий ПН 75 × 40, 0,6 мм, 3 м', unit: 'шт', p: 480 },
  gklUA: { name: 'Профиль усиленный UA 75, 2 мм, 3 м — стойки у дверей', unit: 'шт', p: 2300 },
  gklWool: { name: 'Минвата акустическая 50 мм, плиты', unit: 'м²', p: 230 },
  gklTn25: { name: 'Шурупы TN 25 для ГКЛ, 1000 шт', unit: 'уп', p: 650 },
  gklTn35: { name: 'Шурупы TN 35 для ГКЛ, 1000 шт', unit: 'уп', p: 850 },
  gklDowel: { name: 'Дюбель-гвоздь 6 × 40, 100 шт — ПН к стяжке', unit: 'уп', p: 350 },
  gklDowelGB: { name: 'Дюбель для ячеистого бетона с шурупом — крайние стойки к стенам', unit: 'шт', p: 18 },
  gklScrewW: { name: 'Саморез по дереву 4,2 × 51 — верхний ПН к балкам и бобышкам', unit: 'шт', p: 3 },
  gklTape: { name: 'Лента уплотнительная 50 мм, 30 м — под профили по контуру', unit: 'рул', p: 450 },
  gklFug: { name: 'Шпаклёвка для швов ГКЛ, 25 кг', unit: 'меш', p: 950 },
  gklArm: { name: 'Лента армирующая для швов ГКЛ', unit: 'м', p: 6 },
  plywood18: { name: 'Фанера 18 мм — закладные под навесное', unit: 'м²', p: 900 },
  foamGlue: { name: 'Клей-пена для блоков, 870 мл', unit: 'бал', p: 750 },
  wallTie: { name: 'Связь кладки — оцинкованная перфорированная пластина', unit: 'шт', p: 30 },
  chaseGlue: { name: 'Клей цементный в штробы, 25 кг', unit: 'меш', p: 450 },
  'lint_2ПБ10-1': { name: 'Перемычка 2ПБ10-1', unit: 'шт', p: 600 },
  'lint_2ПБ13-1': { name: 'Перемычка 2ПБ13-1', unit: 'шт', p: 700 },
  'lint_2ПБ16-2': { name: 'Перемычка 2ПБ16-2', unit: 'шт', p: 850 },
  'lint_2ПБ17-2': { name: 'Перемычка 2ПБ17-2', unit: 'шт', p: 900 },
  'lint_2ПБ19-3': { name: 'Перемычка 2ПБ19-3', unit: 'шт', p: 1000 },
  'lint_2ПБ22-3': { name: 'Перемычка 2ПБ22-3', unit: 'шт', p: 1150 },
  'lint_2ПБ25-3': { name: 'Перемычка 2ПБ25-3', unit: 'шт', p: 1300 },
  'lint_2ПБ26-4': { name: 'Перемычка 2ПБ26-4', unit: 'шт', p: 1400 },
  'lint_2ПБ29-4': { name: 'Перемычка 2ПБ29-4', unit: 'шт', p: 1600 },
  'lint_2ПБ30-4': { name: 'Перемычка 2ПБ30-4', unit: 'шт', p: 1700 },
  studM12: { name: 'Шпилька М12 с гайкой и шайбой', unit: 'шт', p: 90 },
  studM16: { name: 'Шпилька М16 с гайкой и шайбой', unit: 'шт', p: 150 },
  // кровля
  lumber: { name: 'Пиломатериал хвоя 1–2 сорт, естественной влажности', unit: 'м³', p: 17500 },
  lumberDry: { name: 'Доска камерной сушки 50×250, 6 м, нестроганая — прогоны зашиваются', unit: 'м³', p: 29000 },
  nailsPur: { name: 'Гвозди 4×100 — сшить пакеты досок', unit: 'кг', p: 250 },
  antiseptic: { name: 'Антисептик и огнебиозащита', unit: 'л', p: 120 },
  eaveStrip: { name: 'Карнизная планка, 2 м', unit: 'шт', p: 430 },
  edgeStrip: { name: 'Торцевая планка, 2 м', unit: 'шт', p: 430 },
  drip: { name: 'Капельник, 2 м', unit: 'шт', p: 300 },
  windMemb: { name: 'Ветрозащитная мембрана, рулон 75 м²', unit: 'рул', p: 3800 },
  sealTape: { name: 'Уплотнительная лента под контробрешётку', unit: 'м', p: 25 },
  profSheet: { name: 'Профнастил С21 0,5 мм, покрытие Пурал (у моря)', unit: 'лист', p: 4600 },
  roofScrew: { name: 'Саморез кровельный с шайбой', unit: 'шт', p: 4 },
  profRidge: { name: 'Конёк для профнастила, 2 м, с вентилируемым уплотнителем', unit: 'шт', p: 1350 },
  ventMesh: { name: 'Лента-сетка вентиляционная для карниза, металлическая', unit: 'м', p: 250 },
  eaveSeal: { name: 'Уплотнитель профильный нижний под профнастил С21', unit: 'м', p: 120 },
  gutter: { name: 'Желоб', unit: 'м', p: 700 },
  funnel: { name: 'Воронка', unit: 'шт', p: 900 },
  downpipe: { name: 'Труба водосточная', unit: 'м', p: 650 },
  gutterBr: { name: 'Кронштейн желоба', unit: 'шт', p: 200 },
  elbowSet: { name: 'Колено, слив, хомуты — на стояк', unit: 'компл', p: 1800 },
  snowGuard: { name: 'Снегозадержатель трубчатый, 3 м', unit: 'шт', p: 2200 },
  soffit: { name: 'Софит для подшивки свесов', unit: 'м²', p: 750 },
  woodPaint: { name: 'Краска или лазурь для дерева снаружи, 2,7 л — лобовые доски', unit: 'бан', p: 2400 },
  plywood: { name: 'Фанера 12 мм', unit: 'м²', p: 650 },
  raftBr: { name: 'Уголок или скоба для стропил', unit: 'шт', p: 60 },
  hanger: { name: 'Опора бруса 50×200', unit: 'шт', p: 90 },
  screwWood: { name: 'Гвозди и саморезы по дереву', unit: 'кг', p: 450 },
  chimPass: { name: 'Проходной элемент дымохода через кровлю', unit: 'шт', p: 6500 },
  ventPass: { name: 'Проходной элемент и утеплённый выход вентиляции', unit: 'шт', p: 4500 },
  atticDoor: { name: 'Дверца на чердак 600×800', unit: 'шт', p: 4000 },
  grilleGable: { name: 'Решётка проветривания фронтона с сеткой', unit: 'шт', p: 700 },
  ventCap: { name: 'Колпак с сеткой от птиц на вентвыход', unit: 'шт', p: 1800 },
  sparkCap: { name: 'Искрогаситель с сеткой на дымоход', unit: 'шт', p: 2500 },
  meshSteel: { name: 'Сетка стальная оцинкованная, ячейка 5 мм, рулон 1 × 10 м', unit: 'рул', p: 1800 },
  leafGuard: { name: 'Сетка-листоуловитель в воронку', unit: 'шт', p: 300 },
  dnWire: { name: 'Проволока стальная оцинкованная Ø8 — токоотводы', unit: 'м', p: 140 },
  dnHolder: { name: 'Держатель токоотвода на стену и карниз', unit: 'шт', p: 90 },
  dnClampR: { name: 'Зажим токоотвода к профнастилу', unit: 'шт', p: 450 },
  dnClampE: { name: 'Зажим проволока — полоса', unit: 'шт', p: 350 },
  ladderWall: { name: 'Лестница стеновая с кронштейнами, 3 м', unit: 'шт', p: 12000 },
  ladderRoof: { name: 'Лестница кровельная, 1,8 м', unit: 'шт', p: 7500 },
  walkway: { name: 'Мостик переходной 1,25 м с перилом', unit: 'шт', p: 5500 },
  purWp: { name: 'Гидроизол — под прогоны на пятках, 2 слоя', unit: 'м²', p: 150 },
  purTapeIn: { name: 'Лента пароизоляционная — гнёзда прогонов во фронтонах, изнутри', unit: 'рул', p: 750 },
  purTapeOut: { name: 'Лента паропроницаемая — гнёзда прогонов, снаружи поверх ПСУЛ', unit: 'рул', p: 450 },
  purPsul: { name: 'ПСУЛ 15/20–40 мм — зазор у прогона в гнезде, снаружи', unit: 'рул', p: 650 },
  purCap: { name: 'Фартук из оцинковки с капельником — над выпуском прогона', unit: 'шт', p: 600 },
  // окна и двери
  window: { name: 'Окно ПВХ 70 мм, двухкамерный стеклопакет, с установкой', unit: 'м²', p: 11500 },
  sillSet: { name: 'Подоконник, отлив, откосы — на окно', unit: 'компл', p: 4500 },
  doorEntry: { name: 'Входная дверь утеплённая с терморазрывом, с установкой', unit: 'шт', p: 45000 },
  doorIn: { name: 'Межкомнатная дверь с коробкой и фурнитурой', unit: 'шт', p: 9500 },
  // электрика
  cab15: { name: 'Кабель ВВГнг-LS 3×1,5', unit: 'м', p: 75 },
  cab25: { name: 'Кабель ВВГнг-LS 3×2,5', unit: 'м', p: 110 },
  cab525: { name: 'Кабель ВВГнг-LS 5×2,5', unit: 'м', p: 190 },
  cab34: { name: 'Кабель ВВГнг-LS 3×4', unit: 'м', p: 180 },
  cab54: { name: 'Кабель ВВГнг-LS 5×4', unit: 'м', p: 290 },
  cabIn: { name: 'Кабель ввода от щита учёта, 5×10, бронированный', unit: 'м', p: 900 },
  pnd63: { name: 'Труба ПНД 63 для кабеля', unit: 'м', p: 90 },
  steelP: { name: 'Труба стальная электротехническая 20 мм с муфтами и креплением — по чердаку и над потолком свода', unit: 'м', p: 220 },
  box: { name: 'Подрозетник', unit: 'шт', p: 25 },
  boxHollow: { name: 'Подрозетник для полых стен — перегородки ГКЛ', unit: 'шт', p: 45 },
  jbox: { name: 'Распаечная коробка металлическая, глухая, IP44 — на чердаке', unit: 'шт', p: 450 },
  lbox: { name: 'Монтажная коробка металлическая под светильник — на закладной потолка', unit: 'шт', p: 250 },
  panelBox: { name: 'Щит на 60 модулей с шинами', unit: 'шт', p: 5500 },
  panelBox72: { name: 'Щит на 72 модуля (4 × 18), шины N и PE', unit: 'шт', p: 7000 },
  panelBox96: { name: 'Щит на 96 модулей (4 × 24), шины N и PE', unit: 'шт', p: 8500 },
  panelBox120: { name: 'Щит на 120 модулей (5 × 24), шины N и PE', unit: 'шт', p: 10500 },
  qsIn: { name: 'Выключатель нагрузки 3P 40 А — ввод', unit: 'шт', p: 1100 },
  spd: { name: 'УЗИП класс II, 3P+N', unit: 'шт', p: 3000 },
  vRelay: { name: 'Реле напряжения 1P 40 А', unit: 'шт', p: 2500 },
  combBus: { name: 'Гребёнчатые шины, наконечники, маркировка', unit: 'компл', p: 2500 },
  panelWire: { name: 'Провод ПуГВ для разводки щита, кабель управления котлом', unit: 'компл', p: 2200 },
  crossMod: { name: 'Кросс-модуль 4×7 100 А на DIN-рейку', unit: 'шт', p: 1200 },
  inputSet: { name: 'Вводной автомат 3P 25 А, реле напряжения, УЗИП, клеммы', unit: 'компл', p: 9500 },
  prioRelay: { name: 'Реле приоритета нагрузки (котёл отключается первым)', unit: 'шт', p: 5500 },
  genSwitch: { name: 'Переключатель «сеть — генератор» I-0-II', unit: 'шт', p: 4500 },
  genInlet: { name: 'Вводная вилка для генератора 32 А IP44', unit: 'шт', p: 2500 },
  brk1: { name: 'Автомат 1P', unit: 'шт', p: 350 },
  brk2: { name: 'Автомат 2P', unit: 'шт', p: 800 },
  brk3: { name: 'Автомат 3P', unit: 'шт', p: 1200 },
  rcbo: { name: 'Дифавтомат 1P+N, 30 мА', unit: 'шт', p: 1800 },
  rcboA: { name: 'Дифавтомат 1P+N, 30 мА, тип A', unit: 'шт', p: 2600 },
  rcd2: { name: 'УЗО 2P 40 А, 30 мА', unit: 'шт', p: 2500 },
  rcd4: { name: 'УЗО 4P 25–40 А, 30 мА, тип A', unit: 'шт', p: 6000 },
  peTerm: { name: 'Клемма PE на DIN-рейку, 16 мм²', unit: 'шт', p: 350 },
  kup: { name: 'Коробка уравнивания потенциалов с шиной, скрытой установки', unit: 'шт', p: 450 },
  pugv4: { name: 'Провод ПуГВ 1×4 жёлто-зелёный', unit: 'м', p: 60 },
  photoRelay: { name: 'Фотореле и таймер водонагревателя', unit: 'компл', p: 2400 },
  sock2: { name: 'Розетка двойная с рамкой', unit: 'шт', p: 600 },
  sock: { name: 'Розетка с рамкой', unit: 'шт', p: 350 },
  sockIP: { name: 'Розетка влагозащищённая IP44–54', unit: 'шт', p: 650 },
  switchD: { name: 'Выключатель с рамкой', unit: 'шт', p: 350 },
  outletT: { name: 'Кабельный вывод с клеммой', unit: 'шт', p: 150 },
  lampC: { name: 'Светильник потолочный', unit: 'шт', p: 1500 },
  lampW: { name: 'Бра, подсветка', unit: 'шт', p: 1200 },
  lampOut: { name: 'Светильник уличный IP54', unit: 'шт', p: 2500 },
  // слаботочка и умный дом
  lvCab: { name: 'Шкаф 19" настенный 6U, глубина 350 мм', unit: 'шт', p: 8300 },
  lvPatch: { name: 'Патч-панель 19" на 24 порта cat.5e', unit: 'шт', p: 2500 },
  lvSwitch: { name: 'Коммутатор гигабитный на 9 портов, 8 PoE+ (63 Вт)', unit: 'шт', p: 10100 },
  lvRouter: { name: 'Роутер гигабитный: 1 WAN + 3 LAN', unit: 'шт', p: 5500 },
  nvr: { name: 'Видеорегистратор IP на 8 каналов с 8 портами PoE', unit: 'шт', p: 8600 },
  nvrHdd: { name: 'Жёсткий диск 2 ТБ для видеонаблюдения', unit: 'шт', p: 14700 },
  ups: { name: 'ИБП 850 ВА / 480 Вт', unit: 'шт', p: 7200 },
  pdu: { name: 'Блок розеток 19" на 6 розеток', unit: 'шт', p: 1500 },
  lvSmall: { name: 'Патч-корды, полки, розетка, кабельный ввод, бирки', unit: 'компл', p: 3500 },
  cam: { name: 'IP-камера уличная PoE 4 Мп', unit: 'шт', p: 4500 },
  apW: { name: 'Точка доступа Wi-Fi', unit: 'шт', p: 4500 },
  lanS: { name: 'Розетка RJ45', unit: 'шт', p: 450 },
  utp: { name: 'Кабель UTP cat5e', unit: 'м', p: 30 },
  intercom: { name: 'Видеодомофон IP: вызывная панель и монитор, питание PoE', unit: 'компл', p: 12000 },
  hub: { name: 'Контроллер умного дома (Zigbee)', unit: 'шт', p: 6000 },
  leak: { name: 'Датчик протечки', unit: 'шт', p: 1100 },
  leakKit: { name: 'Защита от протечек «Аквасторож Эксперт 1×20»: контроллер на батарейках, кран 3/4" с приводом, 2 датчика', unit: 'компл', p: 13660 },
  leakE: { name: 'Датчик протечки проводной «Эксперт», провод 6 м', unit: 'шт', p: 1590 },
  leakC: { name: 'Датчик протечки проводной «Классика», проходной, провод 4 м', unit: 'шт', p: 990 },
  leakCab: { name: 'Провод датчика протечки длиннее стандартного, под заказ', unit: 'м', p: 30 },
  valveM: { name: 'Кран с электроприводом на вводе', unit: 'шт', p: 4500 },
  smoke: { name: 'Датчик дыма', unit: 'шт', p: 1300 },
  coS: { name: 'Датчик угарного газа', unit: 'шт', p: 2000 },
  pir: { name: 'Датчик движения', unit: 'шт', p: 1200 },
  // вода и канализация
  pnd32: { name: 'Труба ПНД 32 питьевая', unit: 'м', p: 95 },
  sleeve110: { name: 'Гильза — труба 110–160', unit: 'м', p: 350 },
  pex20w: { name: 'Труба PE-Xa или PE-RT 20 для воды, в гофре', unit: 'м', p: 140 },
  pex25w: { name: 'Труба PE-Xa 25 для воды, в гофре — магистраль к коллектору санузлов', unit: 'м', p: 230 },
  pexFit: { name: 'Фитинг для PEX', unit: 'шт', p: 350 },
  valveBall: { name: 'Кран шаровой', unit: 'шт', p: 450 },
  filterSet: { name: 'Фильтр, редуктор, манометр на вводе', unit: 'компл', p: 8000 },
  waterOut: { name: 'Коллектор воды с краном на каждом выходе — по выходам, с креплением и заглушками', unit: 'выход', p: 750 },
  dhwSafe: { name: 'Группа безопасности водонагревателя: обратный клапан, предохранительный клапан на давление бака, воронка с разрывом струи и сифон', unit: 'компл', p: 2500 },
  relief32: { name: 'Труба ПП 32 серая с отводами 45° и вторая воронка — сброс клапанов в трап', unit: 'м', p: 160 },
  cleanout: { name: 'Ревизия или прочистка ПВХ с крышкой', unit: 'шт', p: 300 },
  hatch: { name: 'Люк-невидимка под плитку 300×400', unit: 'шт', p: 2500 },
  pvc110: { name: 'Труба ПВХ 110 для канализации', unit: 'м', p: 300 },
  pvc50: { name: 'Труба ПВХ 50', unit: 'м', p: 140 },
  fit110: { name: 'Фасонина ПВХ 110: отвод, тройник, ревизия', unit: 'шт', p: 250 },
  fit50: { name: 'Фасонина ПВХ 50', unit: 'шт', p: 90 },
  trapF: { name: 'Трап 110 с сухим затвором', unit: 'шт', p: 2500 },
  // отопление
  boiler6: { name: 'Электрокотёл 6 кВт, 380 В', unit: 'шт', p: 18000 },
  boilerKit: { name: 'Насос, расширительный бак, группа безопасности, краны, фильтр', unit: 'компл', p: 18000 },
  safeTherm: { name: 'Аварийный термостат накладной 55 °C — на подаче тёплого пола', unit: 'шт', p: 1800 },
  bypassV: { name: 'Перепускной клапан у коллектора тёплого пола', unit: 'шт', p: 2500 },
  fillSet: { name: 'Подпитка отопления: кран и обратный клапан 1/2"', unit: 'компл', p: 900 },
  dielU: { name: 'Муфта диэлектрическая 1/2" — водонагреватель', unit: 'шт', p: 350 },
  manifold: { name: 'Коллектор тёплого пола с расходомерами', unit: 'компл', p: 20000 },
  manBox: { name: 'Шкаф коллекторный', unit: 'шт', p: 4500 },
  pex16: { name: 'Труба PE-Xa 16×2,0 с кислородным барьером', unit: 'м', p: 90 },
  pex20h: { name: 'Труба PE-Xa 20 — магистрали к коллектору', unit: 'м', p: 140 },
  eurocone: { name: 'Евроконус 16×2', unit: 'шт', p: 250 },
  clips: { name: 'Скоба-гарпун для трубы', unit: 'шт', p: 4 },
  servo: { name: 'Сервопривод на петлю', unit: 'шт', p: 1500 },
  thermo: { name: 'Комнатный термостат', unit: 'шт', p: 2500 },
  ufhCtrl: { name: 'Контроллер тёплого пола', unit: 'шт', p: 6000 },
  conv500: { name: 'Электроконвектор 500 Вт', unit: 'шт', p: 5500 },
  conv750: { name: 'Электроконвектор 750 Вт', unit: 'шт', p: 6500 },
  conv1000: { name: 'Электроконвектор 1000 Вт', unit: 'шт', p: 7500 },
  conv1500: { name: 'Электроконвектор 1500 Вт', unit: 'шт', p: 8500 },
  conv2000: { name: 'Электроконвектор 2000 Вт', unit: 'шт', p: 10500 },
  towelE: { name: 'Электрополотенцесушитель', unit: 'шт', p: 7000 },
  dhw: { name: 'Водонагреватель накопительный напольный', unit: 'шт', p: 22000 },
  ac: { name: 'Кондиционер инверторный с монтажом', unit: 'шт', p: 45000 },
  stove: { name: 'Печь-камин стальная 8 кВт', unit: 'шт', p: 45000 },
  chimSand: { name: 'Дымоход сэндвич 150/250', unit: 'м', p: 3200 },
  chimKit: { name: 'Старт, тройник, зонт, хомуты, разделка', unit: 'компл', p: 9000 },
  stoveAir: { name: 'Воздуховод притока к печи Ø100', unit: 'м', p: 450 },
  // вентиляция
  mvhr: { name: 'Приточно-вытяжная установка с рекуператором 350 м³/ч, подпотолочная: ЕС-вентиляторы, фильтры, электропреднагрев, пульт', unit: 'шт', p: 165000 },
  mvhrBox: { name: 'Короб рекуператора в холле: профиль, ГКЛ, лючок 600×600, звукоизоляция', unit: 'компл', p: 6500 },
  mvhrDrain: { name: 'Отвод конденсата: сухой сифон, труба Ø32 до канализации санузла', unit: 'компл', p: 2500 },
  mvhrCab: { name: 'Кабель пульта рекуператора: экранированный, сечение и жилы — по паспорту установки; в гофре', unit: 'м', p: 90 },
  mvhrCtl: { name: 'Подрозетник под пульт рекуператора', unit: 'шт', p: 60 },
  silencer: { name: 'Шумоглушитель Ø160, 1 м — на притоке и вытяжке у установки', unit: 'шт', p: 3500 },
  gableGrille: { name: 'Решётка во фронтон Ø160 с сеткой от птиц и козырьком; гильза сквозь кладку', unit: 'шт', p: 2500 },
  diffSup: { name: 'Потолочный приточный диффузор Ø125 с камерой и регулировкой', unit: 'шт', p: 2200 },
  valveExt: { name: 'Вытяжной клапан потолочный Ø125 (тарельчатый, с регулировкой)', unit: 'шт', p: 700 },
  grilleW: { name: 'Решётка на стену 200×100 с переходником на Ø125 и регулятором', unit: 'шт', p: 1200 },
  grilleEx: { name: 'Вытяжная решётка с регулировкой', unit: 'шт', p: 600 },
  ductIns: { name: 'Воздуховод утеплённый Ø125–160: гибкий, изоляция 50 мм в плёнке; хомуты, тройники', unit: 'м', p: 1100 },
  blockPipe: { name: 'Труба Ø125 в изоляции (снаружи Ø160), 1 м, с переходом на канал вентблока', unit: 'шт', p: 1900 },
  hoodDuct: { name: 'Короб вытяжки кухни: плоский канал 55×110, отводы, обратный клапан', unit: 'компл', p: 3500 },
  // отделка
  facadeSys: { name: 'Фасад по пеноблоку: грунт, сетка, базовый слой, декоративная штукатурка', unit: 'м²', p: 650 },
  plasterM2: { name: 'Штукатурка гипсовая тонкослойная по газобетону, 5–7 мм', unit: 'м²', p: 110 },
  paintSet: { name: 'Шпаклёвка, грунт, краска в 2 слоя', unit: 'м²', p: 180 },
  primerDeep: { name: 'Грунт глубокого проникновения под штукатурку, 10 л', unit: 'кан', p: 900 },
  beacons: { name: 'Перфоуголок, 3 м — углы и откосы', unit: 'шт', p: 70 },
  meshJoint: { name: 'Сетка штукатурная на стыки бетона и блока, рулон 50 м', unit: 'рул', p: 1500 },
  tileWall: { name: 'Плитка стен с клеем и затиркой', unit: 'м²', p: 1200 },
  wpCoat: { name: 'Обмазочная гидроизоляция с лентой', unit: 'кг', p: 230 },
  porcelain: { name: 'Керамогранит с клеем', unit: 'м²', p: 1300 },
  tileFloor: { name: 'Плитка пола с клеем', unit: 'м²', p: 1200 },
  laminate: { name: 'Ламинат 33 класс с подложкой для тёплого пола', unit: 'м²', p: 1100 },
  skirting: { name: 'Плинтус', unit: 'м', p: 250 },
  stretch: { name: 'Натяжной потолок по скатам свода: полотно ПВХ, профили, вставка, закладные', unit: 'м²', p: 1000 },
  stretchR: { name: 'Натяжной потолок комнат: полотно ПВХ матовое, профиль, вставка, обводы углов и труб', unit: 'м²', p: 550 },
  stretchEmb: { name: 'Закладная натяжного потолка: платформа под светильник, кольцо под диффузор или датчик', unit: 'шт', p: 200 },
  purBox: { name: 'Короб прогона: профиль, ГКЛ, уголок, шпаклёвка', unit: 'м', p: 700 },
  wc: { name: 'Унитаз-компакт', unit: 'шт', p: 9000 },
  basin: { name: 'Раковина с тумбой и смесителем', unit: 'шт', p: 11500 },
  handbasin: { name: 'Рукомойник со смесителем', unit: 'шт', p: 5000 },
  tub: { name: 'Ванна акриловая со смесителем', unit: 'шт', p: 22000 },
  shower: { name: 'Душ: трап или поддон, стекло, смеситель', unit: 'шт', p: 30000 },
  sinkK: { name: 'Мойка кухонная со смесителем', unit: 'шт', p: 9000 },
  // снаружи
  inlet: { name: 'Дождеприёмник 300×300 с корзиной', unit: 'шт', p: 1800 },
  pvc110o: { name: 'Труба наружная ПВХ 110', unit: 'м', p: 350 },
  elbow110o: { name: 'Отвод 45° наружный 110', unit: 'шт', p: 220 },
  tee110o: { name: 'Тройник 45° наружный 110', unit: 'шт', p: 350 },
  stormWell: { name: 'Колодец-пескоуловитель Ø315–400', unit: 'шт', p: 6500 },
  drainPipe: { name: 'Труба дренажная 110 в геотекстиле', unit: 'м', p: 180 },
  drainWell: { name: 'Колодец смотровой Ø315', unit: 'шт', p: 6000 },
  drainPump: { name: 'Колодец-накопитель с дренажным насосом', unit: 'компл', p: 45000 },
  earthRod: { name: 'Электрод заземления омеднённый 16 мм × 3 м', unit: 'шт', p: 3000 },
  earthStrip: { name: 'Полоса стальная оцинкованная 40×4', unit: 'м', p: 190 },
  pugv16: { name: 'Провод ПуГВ 1×16', unit: 'м', p: 260 },
  meshGlue: { name: 'Сетка 160 г/м² и базовый клей', unit: 'м²', p: 350 },
  plinthFin: { name: 'Цокольная штукатурка или плитка', unit: 'м²', p: 700 },
  plinthFlash: { name: 'Цокольный отлив', unit: 'м', p: 280 },
  canopy: { name: 'Козырёк над входом на кронштейнах', unit: 'шт', p: 25000 },
  bioSt: { name: 'Станция биологической очистки на 5 человек, с насосом сброса (Пр)', unit: 'шт', p: 190000 },
  // прочее
  mixerTrip: { name: 'Доставка бетона миксером, рейс', unit: 'рейс', p: 6000 },
  delivery: { name: 'Доставка материалов: манипулятор, грузотакси', unit: 'компл', p: 40000 },
  plateRent: { name: 'Аренда виброплиты', unit: 'сут', p: 1500 },
  scaffold: { name: 'Аренда лесов', unit: 'мес', p: 15000 },
  waste: { name: 'Контейнер под мусор 8 м³', unit: 'шт', p: 7000 },
  consum: { name: 'Расходники: диски, свёрла, мешки, перчатки', unit: 'компл', p: 25000 },
  // работы бригады
  wExcav: { name: 'Земляные работы', unit: 'м³', w: 800 },
  wFill: { name: 'Песок слоями с виброплитой', unit: 'м³', w: 450 },
  wPrep: { name: 'Подбетонка по маякам', unit: 'м²', w: 300 },
  wJoints: { name: 'Заделка швов ФБС', unit: 'м', w: 120 },
  wBelt: { name: 'Армопояс: опалубка, арматура, заливка', unit: 'м', w: 1200 },
  wSewer: { name: 'Канализация под полом', unit: 'м', w: 500 },
  wCore: { name: 'Алмазное бурение проходов в ФБС', unit: 'проход', w: 3000 },
  wMas400: { name: 'Кладка наружных стен и фронтонов', unit: 'м³', w: 2800 },
  wMas250: { name: 'Кладка стен 250', unit: 'м³', w: 3200 },
  wGkl: { name: 'Перегородки ГКЛ: каркас, вата, обшивка 2 × 2 слоя, закладные, заделка швов', unit: 'м²', w: 1300 },
  wCut: { name: 'Нарезка шва в стяжке и заполнение', unit: 'м', w: 150 },
  wLintel: { name: 'Укладка перемычек', unit: 'шт', w: 600 },
  wTopBelt: { name: 'Верхний пояс: опалубка, арматура, заливка', unit: 'м', w: 1500 },
  wRoofProf: { name: 'Стропильная система и профнастил', unit: 'м²', w: 1400 },
  wGutter: { name: 'Водосток', unit: 'м', w: 500 },
  wRoofEarth: { name: 'Токоотводы кровли и заземлитель с замером', unit: 'компл', w: 9000 },
  wLadder: { name: 'Лестницы и мостик на кровлю', unit: 'компл', w: 6000 },
  wSoffit: { name: 'Подшивка свесов', unit: 'м²', w: 500 },
  wSill: { name: 'Откосы, подоконник, отлив', unit: 'окно', w: 2500 },
  wDoor: { name: 'Установка межкомнатной двери', unit: 'шт', w: 3500 },
  wElec: { name: 'Электрика черновая: штробы, кабель, подрозетники', unit: 'точка', w: 700 },
  wSteel: { name: 'Монтаж стальной трубы для кабеля по чердаку и над потолком', unit: 'м', w: 250 },
  wPanel: { name: 'Сборка щита', unit: 'компл', w: 15000 },
  wLv: { name: 'Слаботочка: кабель и подключение', unit: 'точка', w: 600 },
  wLvPanel: { name: 'Слаботочный щит: сборка, заделка патч-панели, настройка', unit: 'компл', w: 4000 },
  wPlumb: { name: 'Разводка воды и канализации', unit: 'вывод', w: 2000 },
  wBoiler: { name: 'Котельная: котёл, коллектор, обвязка', unit: 'компл', w: 20000 },
  wStove: { name: 'Печь-камин и дымоход', unit: 'компл', w: 15000 },
  wHeatDev: { name: 'Конвекторы и полотенцесушители', unit: 'шт', w: 1000 },
  wVent: { name: 'Решётки, диффузоры, клапаны: проходы, монтаж', unit: 'шт', w: 1200 },
  wMvhr: { name: 'Рекуператор: подвес, подключение, пусконаладка и балансировка расходов', unit: 'компл', w: 25000 },
  wIns: { name: 'Утепление минватой с пароизоляцией', unit: 'м²', w: 250 },
  wWpFloor: { name: 'Гидроизоляция пола', unit: 'м²', w: 200 },
  wXps: { name: 'Укладка ЭППС', unit: 'м²', w: 150 },
  wUfh: { name: 'Укладка труб тёплого пола и опрессовка', unit: 'м²', w: 450 },
  wScreed: { name: 'Стяжка полусухая машинная', unit: 'м²', w: 600 },
  wFacade: { name: 'Фасадная штукатурка', unit: 'м²', w: 900 },
  wPlaster: { name: 'Тонкослойная штукатурка стен, без маяков', unit: 'м²', w: 320 },
  wPaint: { name: 'Шпаклёвка и покраска стен', unit: 'м²', w: 380 },
  wTileW: { name: 'Плитка стен', unit: 'м²', w: 1500 },
  wTileF: { name: 'Плитка и керамогранит на пол', unit: 'м²', w: 1400 },
  wLam: { name: 'Укладка ламината', unit: 'м²', w: 400 },
  wSkirt: { name: 'Плинтус', unit: 'м', w: 150 },
  wStretch: { name: 'Монтаж натяжного потолка по скатам свода', unit: 'м²', w: 800 },
  wPurBox: { name: 'Короба прогонов: каркас, обшивка, шпаклёвка, покраска', unit: 'м', w: 1300 },
  wStretchR: { name: 'Монтаж натяжного потолка комнат, с закладными', unit: 'м²', w: 550 },
  wFix: { name: 'Установка сантехники', unit: 'шт', w: 3000 },
  wElecFin: { name: 'Розетки, выключатели, светильники', unit: 'точка', w: 250 },
  wPlinth: { name: 'Цоколь: утепление и отделка', unit: 'м²', w: 900 },
  wBlind: { name: 'Отмостка под ключ', unit: 'м²', w: 1100 },
  wStorm: { name: 'Ливнёвка: траншея и укладка', unit: 'м', w: 600 },
  wDrain: { name: 'Дренаж с гидроизоляцией ФБС', unit: 'м', w: 1500 },
  wEarth: { name: 'Контур заземления с замером', unit: 'компл', w: 12000 },
  wPorch: { name: 'Крыльцо', unit: 'компл', w: 25000 },
  wBio: { name: 'Станция биоочистки: котлован, установка, подключение', unit: 'компл', w: 40000 }
};

// кабели по группам: от щита цепочкой через точки группы, по потолку и вниз к точке, запас 15 %
// кабели по маркам — из кабельного журнала щита: длины линий по трассам, линия генератора
function elecCables(L) {
  const out = { '3×1,5': 0, '3×2,5': 0, '5×2,5': 0 };
  for (const [k, v] of Object.entries(elecPanel(L).cab)) out[k] = (out[k] || 0) + v;
  return out;
}
// низковольтные линии: от слаботочного щита до камер, точек доступа, розеток и домофона
function lvRuns(L) {
  return lvPanel(L).utp;
}
const plenE = pts => sum(pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])));
// ---- комплекты труб по трассам (ред. 65): куски по длинам на складе и фасонина в каждом узле ----
// Трассы — ломаные в плане (мм). Узел — каждая вершина и каждая точка, где конец одной трассы садится на другую:
// прямо — ничего (или переходник, если диаметр меньше), поворот 90° — два отвода по 45° (чтобы прошёл трос),
// врезка — косой тройник 45° и отвод 45° на ветке. Свободный конец — по правилам трассы (вывод вверх к прибору, заглушка…).
const fmtL = l => String(Math.round(l) / 1000).replace('.', ',');
const PIPES = {
  o110: { d: 110, name: 'Труба ПВХ 110 наружная (рыжая)', fit: 'рыжий, наружный', len: [3000, 2000, 1000, 500] },
  g50: { d: 50, name: 'Труба ПП 50 канализационная (серая)', fit: 'серый', len: [3000, 2000, 1500, 1000, 750, 500, 250] },
  g110: { d: 110, name: 'Труба ПП 110 канализационная (серая)', fit: 'серый', len: [3000, 2000, 1500, 1000, 750, 500, 250] }
};
// отрезок трассы → куски со склада: меньше всего лишнего и стыков (каждый стык — раструб)
function pipeCut(l, S) {
  const s = [...S].sort((a, b) => b - a), big = s[0];
  if (l <= 30) return [];
  let best = null;
  const n0 = Math.floor(l / big);
  for (let k = Math.max(0, n0 - 1); k <= n0; k++) {
    const rem = l - k * big;
    const cands = rem <= 30 ? [[]] : [];
    if (rem > 30) {
      for (const a of s) if (a >= rem) cands.push([a]);
      for (const a of s) for (const b of s) if (b <= a && a + b >= rem) cands.push([a, b]);
    }
    for (const c of cands) {
      const p = [...Array(k).fill(big), ...c], tot = sum(p), score = tot - l + 350 * p.length;
      if (!best || score < best.score) best = { p, score };
    }
  }
  return best ? best.p : [];
}
function pipeKit(runs, o = {}) {
  const K = p => `${Math.round(p[0])},${Math.round(p[1])}`;
  const all = new Map();
  for (const r of runs) for (const p of r.pts) all.set(K(p), p);
  const inner = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (!L2) return false;
    const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
    if (t <= 1e-6 || t >= 1 - 1e-6) return false;
    return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.sqrt(L2) < 2;
  };
  const segs = [];
  for (const r of runs) for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i], b = r.pts[i + 1];
    const cuts = [...all.values()].filter(p => inner(p, a, b)).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]));
    const ch = [a, ...cuts, b];
    for (let j = 0; j + 1 < ch.length; j++) segs.push({ a: ch[j], b: ch[j + 1], run: r, len: Math.hypot(ch[j + 1][0] - ch[j][0], ch[j + 1][1] - ch[j][1]) });
  }
  const nodes = new Map();
  const arm = (p, q, s) => {
    const k = K(p); if (!nodes.has(k)) nodes.set(k, { p, arms: [] });
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    nodes.get(k).arms.push({ u: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], run: s.run, d: s.run.d, kind: s.run.kind });
  };
  for (const s of segs) { arm(s.a, s.b, s); arm(s.b, s.a, s); }
  const pcs = [], fits = new Map();
  const fit = (name, n = 1, note = '') => { if (n <= 0) return; const f = fits.get(name) || { name, qty: 0, notes: new Map() }; f.qty += n; if (note) f.notes.set(note, (f.notes.get(note) || 0) + n); fits.set(name, f); };
  const fam = k => PIPES[k];
  const elbow = (k, n, note) => fit(`Отвод ${fam(k).d} × 45° — ${fam(k).fit}`, n, note);
  const tee = (k, kb, note) => fit(fam(k).d === fam(kb).d ? `Тройник ${fam(k).d} × ${fam(k).d} × 45° — ${fam(k).fit}` : `Тройник ${fam(k).d} × ${fam(kb).d} × 45° — ${fam(k).fit}`, 1, note);
  const red = (k, kb, note) => fit(`Переходник ${fam(k).d} → ${fam(kb).d} — ${fam(k).fit}`, 1, note);
  const dev = (u, v) => Math.acos(Math.max(-1, Math.min(1, -(u[0] * v[0] + u[1] * v[1])))) * 180 / Math.PI; // 0 — прямо, 90 — под углом
  for (const s of segs) for (const l of pipeCut(s.len, fam(s.run.kind).len)) pcs.push({ kind: s.run.kind, l, why: s.run.t || '' });
  for (const nd of nodes.values()) {
    const A = nd.arms;
    if (o.skip && o.skip(nd.p)) continue;
    if (A.length === 1) { if (o.end) o.end(nd.p, A[0], { fit, elbow, pcs, plug: (k, note) => fit(`Заглушка ${fam(k).d} — ${fam(k).fit}`, 1, note) }); continue; }
    // основная пара — самые толстые, идущие по одной прямой
    let main = null;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (dev(A[i].u, A[j].u) < 5) { const w = A[i].d + A[j].d; if (!main || w > main.w) main = { i, j, w }; }
    if (!main) {
      // поворот (и, если есть, врезки в него)
      const srt = A.map((a, i) => [a, i]).sort((x, y) => y[0].d - x[0].d);
      const [a, b] = [srt[0][0], srt[1][0]];
      elbow(a.d >= b.d ? a.kind : b.kind, Math.round(dev(a.u, b.u) / 45), 'на поворотах');
      if (a.d !== b.d) red(a.d > b.d ? a.kind : b.kind, a.d > b.d ? b.kind : a.kind, '');
      for (const [x] of srt.slice(2)) { tee(a.kind, x.kind, ''); elbow(x.kind, 1, 'на врезках'); }
      continue;
    }
    const m1 = A[main.i], m2 = A[main.j], mk = m1.d >= m2.d ? m1.kind : m2.kind;
    if (m1.d !== m2.d) red(mk, m1.d >= m2.d ? m2.kind : m1.kind, '');
    A.forEach((x, i) => {
      if (i === main.i || i === main.j) return;
      tee(mk, x.kind, '');
      elbow(x.kind, Math.max(0, Math.round(dev(m1.u, x.u) / 45) - 1), 'на врезках');
    });
  }
  // куски — по видам и длинам
  const pg = new Map();
  for (const p of pcs) { const k = p.kind + ':' + p.l; const g = pg.get(k) || { kind: p.kind, l: p.l, qty: 0 }; g.qty++; pg.set(k, g); }
  const pipes = [...pg.values()].sort((a, b) => (fam(b.kind).d - fam(a.kind).d) || a.kind.localeCompare(b.kind) || b.l - a.l)
    .map(g => ({ name: `${fam(g.kind).name}, ${fmtL(g.l)} м`, qty: g.qty, unit: 'шт', kind: g.kind, l: g.l, d: fam(g.kind).d }));
  const fitL = [...fits.values()].map(f => ({ name: f.name, qty: f.qty, unit: 'шт', note: f.notes.size > 1 ? [...f.notes].map(([w, n]) => `${n} ${w}`).join(', ') : [...f.notes.keys()].join(''), d: +f.name.match(/\d+/)[0] }))
    .sort((a, b) => b.d - a.d || ['Отвод', 'Тройник', 'Переходник', 'Заглушка'].findIndex(w => a.name.startsWith(w)) - ['Отвод', 'Тройник', 'Переходник', 'Заглушка'].findIndex(w => b.name.startsWith(w)));
  const items = [...pipes, ...fitL];
  const m = {}, nFit = {};
  for (const g of pipes) m[g.kind] = (m[g.kind] || 0) + g.qty * g.l / 1000;
  for (const f of fits.values()) { const d = +f.name.match(/\d+/)[0], k = Object.keys(PIPES).find(q => PIPES[q].d === d && f.name.includes(PIPES[q].fit)); nFit[k] = (nFit[k] || 0) + f.qty; }
  const route = sum(segs.map(s => s.len)) / 1000;
  return { items, pipes, m, nFit, route };
}
// канализация под полом: лежаки 110 — рыжая наружная (в песке под плитой), отводы от приборов 50 — серая
function sewerKit(L) {
  const lines = L.utils.lines.filter(l => l.net === 'k');
  const runs = lines.map(l => ({ pts: l.pts, d: l.d, kind: l.d === 110 ? 'o110' : 'g50', lv: l.lv, id: l.id, t: l.id || '' }));
  const outEnd = (lines.find(l => l.id === 'outlet') || {}).pts;
  const isOut = p => outEnd && Math.hypot(p[0] - outEnd[outEnd.length - 1][0], p[1] - outEnd[outEnd.length - 1][1]) < 2;
  const trap = (lines.find(l => l.id === 'trap') || {}).pts;
  const isTrap = p => trap && Math.hypot(p[0] - trap[0][0], p[1] - trap[0][1]) < 2;
  const rises = [];
  const kit = pipeKit(runs, {
    end(p, a, h) {
      if (isOut(p)) { h.plug(a.kind, 'на выпуск до трубы к станции'); return; }
      if (isTrap(p)) return; // трап 110 с боковым выходом 50 — в своей строке
      // вывод к прибору: два отвода по 45° вверх и кусок над будущим чистым полом, сверху заглушка до черновых сетей
      const lv = a.run.lv ? Math.abs(a.run.pts[0][0] === p[0] && a.run.pts[0][1] === p[1] ? a.run.lv[0] : a.run.lv[a.run.lv.length - 1]) : 400;
      h.elbow(a.kind, 2, 'на выводах вверх к приборам');
      const up = lv + a.d / 2 + 150;
      const S = PIPES[a.kind].len, l = [...S].sort((x, y) => x - y).find(x => x >= up) || S[0];
      h.pcs.push({ kind: a.kind, l, why: 'вывод' });
      h.plug(a.kind, 'на выводы до черновых сетей');
      rises.push({ p, d: a.d, h: up });
    }
  });
  kit.rises = rises;
  kit.title = 'Канализация под полом';
  return kit;
}
// ливнёвка: от дождеприёмников к колодцу-пескоуловителю и выпуск
function stormKit(fd) {
  const S = fd.storm, w = S.well ? [S.well.x, S.well.y] : null;
  const runs = [...S.lines.map(l => ({ pts: l.pts, d: 110, kind: 'o110', t: 'ветка ' + l.id })), ...S.branches.map(b => ({ pts: b, d: 110, kind: 'o110', t: 'врезка' })), ...(S.outlet ? [{ pts: S.outlet, d: 110, kind: 'o110', t: 'выпуск' }] : [])];
  const kit = pipeKit(runs, { skip: p => w && Math.hypot(p[0] - w[0], p[1] - w[1]) < 2 });
  kit.title = 'Ливнёвка';
  return kit;
}
// дом — станция: рыжая 110 по прямой, вход в патрубок станции — уплотнитель в комплекте станции
function stationKit(L) {
  const sp = L.sys.site;
  const kit = pipeKit([{ pts: sp.pipe, d: 110, kind: 'o110', t: 'дом — станция' }], {});
  kit.title = 'Труба к станции';
  return kit;
}

// Вентблок котельной: кладка из блока 250 (как несущие стены) от подбетонки до потолка, три канала — оцинкованные трубы Ø125,
// обложенные блоком; выше потолка — утеплённые трубы к выходам на кровле (vent.block)
function ventBlockMas(L, fd) {
  const w = L.walls.find(q => q.vent), V = L.sys.vent;
  if (!w) return null;
  const z0 = fd && fd.o && fd.o.base === 'prep' ? fd.z.xpsBot : 0, z1 = L.sys.roof.z.ceil, len = w.x1 - w.x0, h = z1 - z0, th = 250;
  const v = len * h * th / 1e9, n = V.block ? Object.keys(V.block.x).length : 3;
  return { x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, z0, z1, len, h, th, v, vBuy: v * 1.05, pcs: Math.ceil(v * 1.05 / (MS.L * MS.H * th / 1e9)), cans: Math.ceil(v * 1.05), ch: n, chD: 125, chL: Math.ceil(h / 1000) };
}
function estimateAll(L, fd, opt = {}) {
  const cover = 'prof', sewer = 'bio';
  const rows = [], W = L.W, H = L.H, T = L.T, S = L.sys, e = S.est, rf = S.roof, hm = S.heat;
  const add = (st, grp, key, qty, note = '', name = null) => {
    if (!(qty > 0)) return;
    const c = ESTP[key];
    if (!c) throw new Error('нет цены: ' + key);
    rows.push({ st, grp, key, name: name || c.name, qty: Math.round(qty * 100) / 100, unit: c.unit, note, work: c.w != null && c.p == null });
  };
  const r1 = v => Math.ceil(v * 10 - 1e-9) / 10;
  // ---- нулевой цикл ----
  const fm = foundMaterials(fd, L).rows, fr = (grp, re) => fm.filter(r => r.grp === grp && re.test(r.name));
  const one = (grp, re) => fr(grp, re)[0];
  const per = fd.plinth.per;
  add('zero', 'Ленты ФБС', 'mortar40', one('ФБС и цоколь', /^Раствор/).qty, 'заделка пустых швов между блоками');
  add('zero', 'Ленты ФБС', 'wJoints', per, 'снаружи и по верху лент');
  add('zero', 'Армопояс по ФБС', 'beltForm', e.belt.forms, `${F1(e.belt.len)} м пояса — проверьте, хватает ли ваших блоков`);
  add('zero', 'Армопояс по ФБС', 'concB20', e.belt.conc, `ядро ${e.belt.core[0]} × ${e.belt.core[1]}`);
  add('zero', 'Армопояс по ФБС', 'reb12', e.belt.r12, `4 стержня, углы, ${e.belt.anchors} анкеров в ФБС`);
  add('zero', 'Армопояс по ФБС', 'reb6', e.belt.r6, 'хомуты через 400');
  add('zero', 'Армопояс по ФБС', 'wire', Math.ceil((e.belt.r12 + e.belt.r6 + e.top.r10 + e.top.r6) / 100), '');
  add('zero', 'Армопояс по ФБС', 'wBelt', e.belt.len, '');
  // канализация под полом и вводы
  const kL = d => sum(L.utils.lines.filter(l => l.net === 'k' && l.d === d).map(l => plenE(l.pts))) / 1000;
  const k110 = kL(110), k50 = kL(50);
  // ред. 65: трубы — кусками по длинам на складе, фасонина — по узлам трассы (sewerKit)
  const sk = sewerKit(L), pcsTxt = kind => sk.pipes.filter(g => g.kind === kind).map(g => `${g.qty} × ${fmtL(g.l)} м`).join(', ');
  add('zero', 'Сети под полом', 'pvc110', sk.m.o110 || k110 * 1.15, `лежаки и выпуск до ленты: ${pcsTxt('o110')}`, 'Труба ПВХ 110 наружная (рыжая) — под полом');
  add('zero', 'Сети под полом', 'pvc50', sk.m.g50 || k50 * 1.15, `отводы от приборов: ${pcsTxt('g50')}`, 'Труба ПП 50 канализационная (серая) — под полом');
  add('zero', 'Сети под полом', 'fit110', sk.nFit.o110 || 10, 'отводы 45°, тройники, переходник, заглушки — по узлам трассы', 'Фасонина 110 рыжая: отводы, тройники, заглушки');
  add('zero', 'Сети под полом', 'fit50', sk.nFit.g50 || 24, 'отводы 45° на выводах к приборам, тройник, заглушки', 'Фасонина 50 серая: отводы, тройник, заглушки');
  add('zero', 'Сети под полом', 'trapF', 1, 'трап в котельной');
  add('zero', 'Сети под полом', 'sleeve110', 4, 'гильзы: вода, кабель, выпуск, лежак через ленту');
  add('zero', 'Сети под полом', 'pnd32', plenE(L.utils.lines.find(l => l.id === 'inlet').pts) / 1000 + plenE(S.site.water) / 1000 + 1, 'ввод воды до границы участка; дальше — по источнику');
  add('zero', 'Сети под полом', 'pnd63', plenE(S.site.cable) / 1000 + 3, 'кабель ввода — сквозь ленту в трубе');
  add('zero', 'Сети под полом', 'wSewer', k110 + k50, '');
  { const ids = Array.isArray(opt.drill) && opt.drill.length ? opt.drill : ['К1', 'К2', 'В1', 'Э1'];
    add('zero', 'Сети под полом', 'wCore', ids.length, `${ids.join(', ')} — по листу «Гильзы», с выездом`); }
  for (const r of fr('Пол по грунту', /^Снять растительный/)) add('zero', 'Пол по грунту', 'wExcav', r.qty, r.note);
  for (const r of fr('Пол по грунту', /^Геотекстиль/)) add('zero', 'Пол по грунту', 'geo150', r.qty, '');
  for (const r of fr('Пол по грунту', /^Песок/)) { add('zero', 'Пол по грунту', 'sand', r.qty, r.note); add('zero', 'Пол по грунту', 'wFill', r.qty, ''); }
  for (const r of fr('Пол по грунту', /^Бетон В15/)) add('zero', 'Пол по грунту', 'concB15', r.qty, r.note);
  for (const r of fr('Пол по грунту', /^Бетон В[\d,]+ — подбетонка/)) { void r; add('zero', 'Пол по грунту', 'wPrep', fd.prepA, ''); }
  for (const r of fr('Пол по грунту', /^Арматура Ø8/)) add('zero', 'Пол по грунту', 'reb8', r.qty, r.note);
  for (const r of fr('Пол по грунту', /^Плёнка ПЭ 200 мкм по песку/)) add('zero', 'Пол по грунту', 'film', r.qty, r.note || 'пароизоляция по песку');
  // ---- коробка ----
  const m = e.masonry, gab = id => m.find(q => q.gable && q.name.startsWith(id));
  // блоки — по порядовке: с подрезкой, обрезки идут в дело, +3 % на бой; без порядовки — по объёму +5 %
  const MP = typeof msPlanCached === 'function' ? msPlanCached(L, fd) : null;
  const bsel = ws => b => (ws === 'outer' ? b.w > 250 : ws.includes(b.w));
  const bv = ws => (MP ? sum(MP.blocks.filter(bsel(ws)).map(b => b.buy * MS.L * MS.H * b.w / 1e9)) : 0);
  const bn = ws => (MP ? sum(MP.blocks.filter(bsel(ws)).map(b => b.buy)) : 0);
  const v400 = MP ? bv('outer') : (m[0].v + sum(m.filter(q => q.gable && q.th > FBS.bearing).map(q => q.v))) * 1.05;
  const VBm = ventBlockMas(L, fd), vVB = VBm ? VBm.vBuy : 0;
  const v250 = (MP ? bv([250]) : (m[1].v + sum(m.filter(q => q.gable && q.th <= FBS.bearing).map(q => q.v))) * 1.05) + vVB;
  add('walls', 'Кладка', 'block400', v400, MP ? `по порядовке ${bn('outer')} блоков ${m[0].block} в один блок, с подрезкой и запасом 3 %` : `наружные стены ${F1(m[0].v * 1.05)} м³ и фронтоны, блок ${m[0].block}`, `Блок D500 класса не ниже ${MSC.rec} — наружные стены и фронтоны ${T} мм`);
  add('walls', 'Кладка', 'block250', v250, (MP ? `несущие стены и внутренний фронтон, ${bn([250])} блоков` : 'несущие стены и внутренний фронтон') + (VBm ? `; вентблок котельной — ещё ${VBm.pcs} блоков` : ''), `Блок D500 класса не ниже ${MSC.rec} 600×300×250 — несущие стены`);
  if (VBm) add('walls', 'Кладка', 'blockDuct', VBm.ch, `каналы вентблока котельной: трубу ставят в кладку, блоки вокруг подрезают; стыки — на герметик; сверху — переход на утеплённую трубу к кровле`);
  add('walls', 'Кладка', 'foamGlue', sum(m.map(q => q.cans)) + (VBm ? VBm.cans : 0), 'с документом производителя на несущую кладку из ячеистого бетона; только для блоков с точной геометрией ±1–2 мм');
  { const ends = e.lintels.filter(l => !l.rc).map(l => (l.kind === 'ext' ? T : 250) / 1000 * 0.3 * 0.6 * 2);
    const vG = (rf.pads || []).length * 0.6 * 0.6 * 0.4 + sum(ends), bags = Math.ceil(vG * 1.05);
    add('walls', 'Кладка', 'chaseGlue', bags, `${F1(vG)} м³ кладки — по два ряда под пятками прогонов и опорами перемычек, ~25 кг на м³`, 'Клей цементный для газобетона — под пятками и опорами перемычек'); }
  if (MP && MP.tieCount) add('walls', 'Кладка', 'wallTie', Math.ceil(MP.tieCount * 1.05), `несущие к наружным — по две в шов через ряд, ${MP.tieCount} шт.`);
  add('walls', 'Кладка', 'mortar40', e.row1Bags, 'первый ряд — на раствор');
  add('walls', 'Кладка', 'wpRoll', e.wpRolls, 'отсечная гидроизоляция в два слоя');
  add('walls', 'Кладка', 'reb8', e.r8, 'армирование кладки в штробы');
  add('walls', 'Кладка', 'chaseGlue', e.chaseBags, '');
  // работу считают по объёму кладки, без запаса на подрезку
  const n400 = m[0].v + sum(m.filter(q => q.gable && q.th > FBS.bearing).map(q => q.v)), n250 = m[1].v + sum(m.filter(q => q.gable && q.th <= FBS.bearing).map(q => q.v));
  add('walls', 'Кладка', 'wMas400', n400, 'по объёму кладки', `Кладка наружных стен и фронтонов ${T}`);
  add('walls', 'Кладка', 'wMas250', n250, '');
  for (const [mk, n] of Object.entries(e.byMark)) add('walls', 'Перемычки', 'lint_' + mk, n, '');
  add('walls', 'Перемычки', 'wLintel', sum(Object.values(e.byMark)), '');
  const lenTop = (sum(L.walls.filter(w => w.outer || w.bearing).map(w => (w.dir === 'x' ? w.x1 - w.x0 : w.y1 - w.y0))) ) / 1000;
  add('walls', 'Верхний пояс', 'concB20', e.top.conc, `по наружным стенам ${T - 100} × 250 и вкладыш ЭППС 100 снаружи, по несущим 250 × 250`);
  add('walls', 'Верхний пояс', 'reb10', e.top.r10, '');
  add('walls', 'Верхний пояс', 'reb6', e.top.r6, `${e.top.nStir} хомутов: над проёмами и по ${TOPB.over} за края — шаг до ${TOPB.s} (${e.top.nStirOp} шт), над глухой кладкой — до ${TOPB.s0}; места — на развёртках стен`);
  add('walls', 'Верхний пояс', 'formBoard', lenTop * 2 * 0.3 * 0.025 * 1.2, 'щиты — потом на подшивку и леса');
  add('walls', 'Верхний пояс', 'xps50', per * 0.25 * 2 * 1.1, 'вкладыш 100 (два слоя по 50) снаружи верхнего пояса — без мостика холода');
  { const lx = e.lintels.filter(l => l.kind === 'ext'), ins = T - 120 * lintN(T);
    if (ins > 0) add('walls', 'Перемычки', ins > 45 ? 'xps60' : 'xps40', Math.ceil(sum(lx.map(l => l.L / 1000 * 0.14)) * 1.2 * 10) / 10, `снаружи перед перемычками наружных стен: ${lintN(T)} × 120 + ${ins} = ${T}`); }
  add('walls', 'Верхний пояс', 'wTopBelt', lenTop, '');
  const rm = rf.mat[cover].rows, rr = (grp, re) => rm.filter(r => r.grp === grp && re.test(r.name));
  for (const r of rr('Метизы', /^Шпилька М12 с гайкой/)) add('walls', 'Верхний пояс', 'studM12', r.qty, r.note);
  for (const r of rr('Метизы', /^Шпилька М16/)) add('walls', 'Фронтоны', 'studM16', r.qty, r.note);
  { // гнёзда прогонов над пятками: гидроизоляция под прогон, ленты по зазору снаружи и изнутри
    const sl = ((MP && MP.gables) || []).flatMap(G => G.holes.filter(h => h.t === 'slot').map(h => Object.assign({ g: G.id }, h)));
    const wpA = sum(sl.map(h => (h.b - h.a) * ((h.pad.x1 - h.pad.x0) + 100))) / 1e6 * 2;
    const per = h => 2 * (Math.max(...h.pur.map(q => q.z1)) - h.z0) + (h.b - h.a);
    const tIn = sum(sl.filter(h => h.g !== 'E').map(per)) / 1000, tOut = sum(sl.filter(h => h.g !== 'XW').map(per)) / 1000;
    if (sl.length) {
      add('walls', 'Фронтоны', 'purWp', Math.max(1, Math.ceil(wpA * 1.2)), `${sl.length} гнёзд под прогоны`);
      add('walls', 'Фронтоны', 'purTapeIn', Math.max(1, Math.ceil(tIn * 1.3 / 25)), `${String(Math.round(tIn * 10) / 10).replace('.', ',')} м — западный и внутренний фронтоны со стороны свода`);
      add('walls', 'Фронтоны', 'purTapeOut', Math.max(1, Math.ceil(tOut * 1.3 / 10)), `${String(Math.round(tOut * 10) / 10).replace('.', ',')} м — наружные фронтоны`);
      add('walls', 'Фронтоны', 'purPsul', Math.max(1, Math.ceil(tOut * 1.15 / 5.6)), 'по контуру зазора в наружной трети гнезда; рулон 5,6 м');
      add('walls', 'Фронтоны', 'purCap', sl.filter(h => h.g !== 'XW').length, 'над каждым выпуском прогона наружу');
    } }
  for (const r of rr('Бетон', /^(Подушки|Пятки|Перемычка дверцы)/)) add('walls', 'Фронтоны', 'concPad', r.qty, r.note, r.name);
  for (const r of rr('Арматура', /Ø12/)) add('walls', 'Фронтоны', 'reb12', r.qty, r.note, r.name);
  for (const r of rr('Арматура', /Ø10/)) add('walls', 'Фронтоны', 'reb10', r.qty, r.note, r.name);
  for (const r of rr('Арматура', /Ø6/)) add('walls', 'Фронтоны', 'reb6', r.qty, r.note, r.name);
  // ---- кровля ----
  const vWood = rf.mat[cover].vWood;
  add('roof', 'Дерево', 'lumber', vWood, 'по раскрою досок: стропила, Мауэрлат, балки, прогон, стойки, брусок — «Кровля → Раскрой»');
  { const mt = rf.mat[cover];
    {
      add('roof', 'Дерево', 'lumberDry', mt.vPurB, `прогоны свода из досок ${PUR.t}×${rf.purS[0].h}: ${mt.nPB} шт по ${PUR.len / 1000} м — коньковый ${rf.purV.n}, боковые по ${rf.purS[0].n}`);
      add('roof', 'Дерево', 'nailsPur', Math.ceil(mt.nailsPur * PUR.nail.kg * 1.1), `${mt.nailsPur} гвоздей ${PUR.nail.d}×${PUR.nail.l}`);
      if (mt.boltsPur) add('roof', 'Дерево', 'studM12', mt.boltsPur, `стяжные шпильки пакетов из ${rf.purS[0].n} досок`);
    }
    add('roof', 'Дерево', 'antiseptic', Math.ceil((vWood + (mt.vPurB || 0)) * 12), 'по 2 слоя до монтажа'); }
  const MAPR = [[/^Карнизная планка/, 'eaveStrip'], [/^Торцевая/, 'edgeStrip'], [/^Капельник/, 'drip'], [/^Ветрозащитная мембрана/, 'windMemb'], [/^Уплотнительная лента/, 'sealTape'],
    [/^Профнастил/, 'profSheet'], [/^Саморезы кровельные/, 'roofScrew'], [/^Конёк с вентилируемым/, 'profRidge'], [/^Лента-сетка/, 'ventMesh'], [/^Уплотнитель профильный/, 'eaveSeal']];
  for (const r of rm.filter(q => q.grp === 'Покрытие')) { const mp = MAPR.find(([re]) => re.test(r.name)); if (mp) add('roof', 'Покрытие', mp[1], r.qty, r.note, mp[1] === 'profSheet' ? r.name : null); }
  const MAPG = [[/^Желоб/, 'gutter'], [/^Воронка/, 'funnel'], [/^Труба водосточная/, 'downpipe'], [/^Кронштейн/, 'gutterBr'], [/^Колено/, 'elbowSet'], [/^Снегозадержатель/, 'snowGuard'], [/^Сетка-листоуловитель/, 'leafGuard']];
  for (const r of rm.filter(q => q.grp === 'Водосток')) { const mp = MAPG.find(([re]) => re.test(r.name)); if (mp) add('roof', 'Водосток', mp[1], r.qty, r.note); }
  for (const r of rr('Отделка', /^Подшивка свесов/)) { add('roof', 'Свесы', 'soffit', r.qty, r.note); add('roof', 'Свесы', 'wSoffit', r.qty, ''); }
  { const fa = 2 * rf.roofLen / 1000 + 4 * rf.slopeLen / 1000, A = fa * 0.19;
    add('roof', 'Свесы', 'woodPaint', Math.ceil(A * 2 * 0.12 / 2.7), `${F1(fa)} м лобовых досок, лицо и низ, 2 слоя`); }
  const MAPM = [[/^Уголок или скоба/, 'raftBr'], [/^Опора бруса/, 'hanger'], [/^Гвозди и саморезы/, 'screwWood']];
  for (const r of rm.filter(q => q.grp === 'Метизы')) { const mp = MAPM.find(([re]) => re.test(r.name)); if (mp) add('roof', 'Метизы', mp[1], r.qty, r.note); }
  const MAPP = [[/^Проходной элемент для дымохода/, 'chimPass'], [/^Проходной элемент и выход/, 'ventPass'], [/^Дверца/, 'atticDoor'], [/^Решётки/, 'grilleGable'], [/^Колпак/, 'ventCap'], [/^Искрогаситель/, 'sparkCap'], [/^Сетка стальная/, 'meshSteel']];
  for (const r of rm.filter(q => q.grp === 'Проходы')) { const mp = MAPP.find(([re]) => re.test(r.name)); if (mp) add('roof', 'Проходы', mp[1], r.qty, r.note); }
  const MAPL = [[/^Проволока/, 'dnWire'], [/^Держатель токоотвода/, 'dnHolder'], [/^Зажим токоотвода/, 'dnClampR'], [/^Зажим проволока/, 'dnClampE'], [/^Электрод/, 'earthRod'], [/^Полоса/, 'earthStrip'],
    [/^Лестница стеновая/, 'ladderWall'], [/^Лестница кровельная/, 'ladderRoof'], [/^Мостик/, 'walkway']];
  for (const r of rm.filter(q => q.grp === 'Молниезащита' || q.grp === 'Безопасность')) { const mp = MAPL.find(([re]) => re.test(r.name)); if (mp) add('roof', r.grp, mp[1], r.qty, r.note, mp[1] === 'earthRod' || mp[1] === 'earthStrip' ? r.name : null); }
  if (rm.some(q => q.grp === 'Молниезащита')) add('roof', 'Молниезащита', 'wRoofEarth', 1, 'сопротивление растеканию — не больше 10 Ом, акт замера');
  if (rm.some(q => q.grp === 'Безопасность')) add('roof', 'Безопасность', 'wLadder', 1, '');
  add('roof', 'Покрытие', 'wRoofProf', rf.area, '');
  add('roof', 'Водосток', 'wGutter', (rr('Водосток', /^Желоб/)[0] || { qty: 0 }).qty, '');
  // ---- окна и двери ----
  const ops = L.walls.flatMap(w => w.openings.map(o => Object.assign({ wall: w.id, outer: w.outer }, o)));
  const wins = ops.filter(o => o.kind === 'win');
  const winA = sum(wins.map(o => (o.b - o.a) * (o.top - o.sill))) / 1e6;
  add('open', 'Окна', 'window', winA, `${wins.length} окон: ${wins.map(o => `${o.id} ${Math.round(o.b - o.a)}×${o.top - o.sill}`).join(', ')}`);
  add('open', 'Окна', 'sillSet', wins.length, '');
  add('open', 'Окна', 'wSill', wins.length, '');
  add('open', 'Двери', 'doorEntry', 1, 'Д-1, 1050');
  const dIn = ops.filter(o => o.kind === 'door' && !o.outer);
  add('open', 'Двери', 'doorIn', dIn.length, dIn.map(o => o.id === 'проём' ? 'гардероб' : o.id).join(', '));
  add('open', 'Двери', 'wDoor', dIn.length, '');
  // ---- сети ----
  const EP = elecPanel(L), cab = elecCables(L), E = S.elec;
  add('mep', 'Электрика', 'cab15', Math.ceil(cab['3×1,5'] / 10) * 10, 'свет, слаботочный щит — по кабельному журналу');
  add('mep', 'Электрика', 'cab25', Math.ceil(cab['3×2,5'] / 10) * 10, 'розетки и приборы');
  add('mep', 'Электрика', 'cab525', Math.ceil(cab['5×2,5'] / 5) * 5, 'варочная панель, котёл');
  add('mep', 'Электрика', 'cab54', Math.ceil((cab['5×4'] || 0) / 5) * 5, 'котёл');
  add('mep', 'Электрика', 'cab34', Math.ceil((cab['3×4'] || 0) / 5) * 5, ELV.gen ? 'уличные розетки и от вводной вилки генератора до щита' : 'уличные розетки');
  add('mep', 'Электрика', 'cabIn', ELP.feed.len, 'от щита учёта до щита дома — длина как в кабельном журнале (W0), уточнить по месту');
  const steelL = Math.ceil(elecSteelLen(L) * 1.05 / 10) * 10;
  add('mep', 'Электрика', 'steelP', steelL, 'перекрытие и свод деревянные: перегоны по чердаку и над потолком свода — только в стальной трубе, каждый кабель своей; по трассам кабельного журнала');
  const devs = E.devices, cnt = k => devs.filter(d => d.k === k).length;
  const pts = devs.filter(d => !['panel', 'lv', 'gen', 'ac', 'fan'].includes(d.k)).length;
  const nBox = cnt('s2') + cnt('s') + cnt('a') + cnt('ws') + cnt('sw') + cnt('out') + cnt('lw'), nHollow = fd.gkl.plan.parts.reduce((s, p) => s + p.boxes.filter(b => ['s', 's2', 'a', 'ws', 'sw', 'out', 'lw'].includes(b.k)).length, 0);
  add('mep', 'Электрика', 'box', nBox - nHollow, nHollow ? 'в кладке' : '');
  add('mep', 'Электрика', 'boxHollow', nHollow, 'точки на перегородках ГКЛ — по развёрткам каркаса');
  { // дополнительное уравнивание потенциалов в санузлах — обязательно (ПУЭ 7.1.88); ред. 86: раньше в проекте не было
    const pn = L.utils.panel, baths = L.rooms.filter(r => /^bath/.test(r.id)), ctr = r => polyCentroid(r.poly);
    const len = sum(baths.map(r => { const q = ctr(r); return (Math.abs(q[0] - pn.x) + Math.abs(q[1] - pn.y)) / 1000 * 1.15 + 2 * ELP.HC / 1000; })) + baths.length * 6;
    add('mep', 'Электрика', 'kup', baths.length, 'по одной в каждом санузле, за люком или в стене у раковины');
    add('mep', 'Электрика', 'pugv4', Math.ceil(len / 5) * 5, 'от шины PE щита до коробок и от них — к ванне или поддону, сушителю, PE розеток'); }
  add('mep', 'Электрика', 'jbox', E.groups.length * 2, 'на балках у люка — чтобы до них можно было добраться');
  add('mep', 'Электрика', 'lbox', cnt('L'), 'светильники на потолке: труба — в металлическую коробку');
  add('mep', 'Электрика', 'wSteel', steelL, 'гибка, муфты, крепление к балкам');
  // щит — по сборке: аппараты, модули, размер корпуса
  for (const [k, n, note] of EP.bom) add('mep', 'Щит', k, n, note);
  add('mep', 'Электрика', 'wElec', pts, `${pts} точек`);
  add('mep', 'Щит', 'wPanel', 1, '');
  const sm = S.smart.devices, sc = k => sm.filter(d => d.k === k).length;
  if (sc('lv')) for (const [k, n, note] of lvPanel(L).bom) add('mep', 'Слаботочка и умный дом', k, n, note);
  add('mep', 'Слаботочка и умный дом', 'utp', Math.ceil(lvRuns(L) / 5) * 5, '');
  add('mep', 'Слаботочка и умный дом', 'cam', sc('cam'), '');
  add('mep', 'Слаботочка и умный дом', 'apW', sc('ap'), '');
  add('mep', 'Слаботочка и умный дом', 'lanS', sc('lan'), '');
  add('mep', 'Слаботочка и умный дом', 'intercom', sc('door') ? 1 : 0, '');
  add('mep', 'Слаботочка и умный дом', 'hub', 1, '');
  if (sc('valve')) {
    const lk = leakPlan(L);
    add('mep', 'Слаботочка и умный дом', 'leakKit', 1, 'кран — на вводе после фильтра; закроется и без света');
    add('mep', 'Слаботочка и умный дом', 'leakE', lk.buy.E, 'последний в цепочке, с контролем обрыва');
    add('mep', 'Слаботочка и умный дом', 'leakC', lk.buy.C, 'проходные, в цепочке перед «Эксперт»');
    add('mep', 'Слаботочка и умный дом', 'leakCab', lk.buy.extraM, 'провод нужной длины — без скруток');
  }
  add('mep', 'Слаботочка и умный дом', 'smoke', sc('smoke'), '');
  add('mep', 'Слаботочка и умный дом', 'coS', sc('co'), 'у печи и в холле у спален');
  add('mep', 'Слаботочка и умный дом', 'pir', sc('pir'), '');
  add('mep', 'Слаботочка и умный дом', 'wLv', sc('cam') + sc('ap') + sc('lan') + sc('door') + sc('mon') + sc('leak'), 'камеры, точки Wi-Fi, розетки RJ45, домофон, датчики протечки');
  add('mep', 'Слаботочка и умный дом', 'wLvPanel', sc('lv'), 'шкаф, патч-панель, настройка сети и регистратора');
  // вода
  // трубы — по трассам: на каждой трассе столько труб, сколько по ней идёт (холодная и горячая — отдельно)
  const wp = waterPlan(L), stW = L.utils.stubs.filter(s => s.net === 'w').length, stK = L.utils.stubs.filter(s => s.net === 'k').length;
  const wPipes = sum(L.utils.stubs.filter(s => s.net === 'w').map(s => (s.tag === 'Х+Г' ? 2 : 1)));
  const bpM = boilerPipes(L), bpW = bpM ? Math.ceil(bpM.len.water) : 8;   // ред. 89: открытая обвязка котельной — по модели труб, а не «около 8 м»
  add('mep', 'Вода и канализация', 'pex20w', (wp.len[20] + wPipes * 0.8 + bpW) * 1.1, `${F1(wp.len[20])} м по трассам — ${wPipes} труб от двух коллекторов к приборам, подъёмы к выводам, обвязка в котельной по стенам ${bpW} м (ввод, водонагреватель, подпитка)`);
  add('mep', 'Вода и канализация', 'pex25w', (wp.len[25] + 2 * 2 * 0.8) * 1.1, `холодная и горячая по ${F1(wp.main.L / 1000)} м, через гильзу В2`);
  add('mep', 'Вода и канализация', 'pexFit', (wPipes + 2) * 2 + 12, 'по фитингу на каждый конец трубы; обвязка в котельной');
  add('mep', 'Вода и канализация', 'waterOut', wp.outs, wp.mans.map(m => `${m.short}: Х ${m.c} + Г ${m.h}`).join('; '));
  add('mep', 'Вода и канализация', 'dhwSafe', 1, `клапан ${DHW.valve} бар — по паспорту бака; сброс — воронкой в трап котельной`);
  if (L.utils.relief) add('mep', 'Вода и канализация', 'relief32', Math.ceil(L.utils.relief.len / 1000 * 1.2 + 1.2), `${F1(L.utils.relief.len / 1000)} м в стяжке от двух воронок (у котла и у водонагревателя) к боковому входу трапа, уклон к трапу; + подъёмы к воронкам`);
  add('mep', 'Вода и канализация', 'cleanout', wp.clean.filter(q => q.part).length, wp.clean.filter(q => q.part).map(q => q.id).join(', '));
  add('mep', 'Вода и канализация', 'hatch', wp.clean.filter(q => q.hatch).length, 'напротив ревизии стояка — в стене между санузлами');
  add('mep', 'Вода и канализация', 'valveBall', 5, 'по схемам котельной: ввод 1", отвод к водонагревателю, его холодная, горячая и слив (поз. 1.1, 1.7, 3.1, 3.5, 3.8); фильтр промывной — без обвода');
  add('mep', 'Вода и канализация', 'filterSet', 1, '');
  add('mep', 'Вода и канализация', 'dielU', 2, 'вход и выход бака');
  { const fan = (S.roof.pens || []).find(p => p.id === 'fan'), run = fan && fan.run ? plenE(fan.run) / 1000 : 0;
    add('mep', 'Вода и канализация', 'pvc110', Math.ceil(5 + run * 1.2), run ? `фановый стояк до кровли; в чердаке — ${F1(run)} м отводами 45° к коньку, в утеплителе: выход — в 4 м от окон` : 'фановый стояк до кровли'); }
  add('mep', 'Вода и канализация', 'wPlumb', stW + stK, `${stW} выводов воды, ${stK} канализации`);
  // отопление
  const uf = hm.ufh, mainsL = sum(hm.mains.map(q => plenE(q.pts))) / 1000;
  add('mep', 'Отопление', 'boiler6', 1, `${hm.ekKW} кВт, три фазы; без встроенного насоса и бака — они отдельно, строкой ниже (со встроенными — их не покупать, насос сверить с расчётом)`, `Электрокотёл ${hm.ekKW} кВт, 380 В`);
  { const BR = boilerRoom(L);
    add('mep', 'Отопление', 'boilerKit', 1, `насос на ${String(Math.round(BR.Qm3 * 100) / 100).replace('.', ',')} м³/ч × ${String(Math.round(BR.Hm * 10) / 10).replace('.', ',')} м, бак ${BR.tankH} л, клапан ${BR.pSafe} бар — по схеме котельной`);
    add('mep', 'Отопление', 'safeTherm', 1, 'в разрыв управления котлом');
    add('mep', 'Отопление', 'bypassV', 1, 'когда закрыты все петли');
    add('mep', 'Отопление', 'fillSet', 1, 'от коллектора котельной в обратку'); }
  add('mep', 'Отопление', 'manifold', 1, `на ${uf.n} петель`);
  add('mep', 'Отопление', 'manBox', 1, '');
  add('mep', 'Отопление', 'pex20h', (bpM ? bpM.len.heat : mainsL) * 1.1, bpM ? `от котла до коллектора по стенам на 1,9–2,0 м, с подъёмами и отводом к баку — ${F1(bpM.len.heat)} м` : 'от котла до коллектора');
  add('mep', 'Отопление', 'servo', uf.n, '');
  add('mep', 'Отопление', 'thermo', sc('th'), '');
  add('mep', 'Отопление', 'ufhCtrl', sc('ufc'), '');
  for (const cv of hm.convs) add('mep', 'Отопление', 'conv' + cv.w, 1, `${cv.id}: ${{ boiler: 'котельная', kitchen: 'кухня-гостиная', entry: 'прихожая' }[cv.room] || 'комната'}`);
  add('mep', 'Отопление', 'towelE', hm.towels.length, hm.towels.map(t => `${t.w} Вт`).join(', '));
  add('mep', 'Отопление', 'dhw', 1, `${hm.dhw.litres} л, ${hm.dhw.kw} кВт, напольный — на вентблок не вешать; цену сверить: напольных моделей меньше, чем настенных`, `Водонагреватель ${hm.dhw.litres} л напольный`);
  add('mep', 'Отопление', 'ac', E.acUnits.length, 'кухня-гостиная и холл, только охлаждение');
  add('mep', 'Отопление', 'stove', 1, `${hm.stove.kw} кВт`);
  // дымоход — из листа «Печь и дымоход»: трубы по 1 и 0,5 м между стартом на печи и зонтом
  const stp = stPlan(L, cover);
  add('mep', 'Отопление', 'chimSand', stp.n1 + stp.n05 * 0.5, `${stp.n1} × 1 м${stp.n05 ? ' + 0,5 м' : ''}; от печи до верха ${(stp.z.top / 1000).toFixed(1).replace('.', ',')} м`);
  add('mep', 'Отопление', 'chimKit', 1, '');
  add('mep', 'Отопление', 'stoveAir', stp.airBuy, 'приток воздуха с улицы сквозь стену к печи');
  add('mep', 'Отопление', 'wBoiler', 1, '');
  add('mep', 'Отопление', 'wStove', 1, '');
  add('mep', 'Отопление', 'wHeatDev', hm.convs.length + hm.towels.length, '');
  // вентиляция
  const vp = S.vent.points, vc = k => vp.filter(p => p.kind === k).length;
  add('mep', 'Вентиляция', 'mvhr', vc('unit'), `под потолком холла; приток ${Math.round(S.vent.supSum)} м³/ч, вытяжка ${Math.round(S.vent.exhSum - S.vent.exh.boiler)} — запас по напору на воздуховоды`);
  add('mep', 'Вентиляция', 'mvhrBox', vc('unit'), 'потолок холла опускается до 2,43 м на длине короба');
  add('mep', 'Вентиляция', 'mvhrDrain', vc('unit'), '');
  { const u = S.vent.unit, pc = S.smart.devices.find(d => d.k === 'mvc');
    if (u && pc) {
      const len = (Math.abs((u.x0 + u.x1) / 2 - pc.x) + Math.abs((u.y0 + u.y1) / 2 - pc.y) + (u.z0 - 1500)) / 1000 + 1.5;
      add('mep', 'Вентиляция', 'mvhrCab', Math.ceil(len), `от установки до пульта на стене холла (1,5 м от пола), с запасом; в одной штробе с питанием не вести — в соседней, через 50 мм`);
      add('mep', 'Вентиляция', 'mvhrCtl', 1, '');
    } }
  add('mep', 'Вентиляция', 'silencer', 2 * vc('unit'), '');
  add('mep', 'Вентиляция', 'gableGrille', vc('gIn') + vc('gOut'), 'забор и выброс в восточном фронтоне, между ними 2,6 м');
  add('mep', 'Вентиляция', 'diffSup', vc('sup'), 'приток в комнаты №1–3');
  add('mep', 'Вентиляция', 'grilleW', vc('supW') + vc('extW'), 'кухня-гостиная: 2 приточные в стене у чердака, вытяжная — в стенке над котельной');
  add('mep', 'Вентиляция', 'valveExt', vc('ext'), 'вытяжка санузлов');
  add('mep', 'Вентиляция', 'grilleEx', vc('out'), 'вытяжка котельной — в канал вентблока');
  add('mep', 'Вентиляция', 'ductIns', Math.ceil(sum(S.vent.ducts.slice(1).map(plenE)) / 1000 * 1.1 + 1.5 * (vc('sup') + vc('supW') + vc('ext') + vc('extW'))), 'по чердаку в утеплителе: приток, вытяжка, с улицы и на улицу');
  add('mep', 'Вентиляция', 'hoodDuct', 1, 'от вытяжки над плитой к своему каналу в котельной');
  if (S.vent.block) add('mep', 'Вентиляция', 'blockPipe', Object.keys(S.vent.block.x).length, 'от каналов вентблока через чердак котельной до выходов на кровле: прямо вверх, каждая в своём просвете между стропилами');
  add('mep', 'Вентиляция', 'wVent', vc('sup') + vc('supW') + vc('ext') + vc('extW') + vc('out') + vc('gIn') + vc('gOut'), '');
  add('mep', 'Вентиляция', 'wMvhr', vc('unit'), '');
  // ---- утепление и пол ----
  for (const r of rr('Утепление', /^Минвата/)) add('warm', 'Утепление', 'minwool', r.qty, r.note);
  for (const r of rr('Утепление', /^Пароизоляция/)) add('warm', 'Утепление', 'vapor', r.qty, r.note);
  for (const r of rr('Утепление', /^Лента для пароизоляции/)) add('warm', 'Утепление', 'vaporTape', r.qty, '');
  for (const r of rr('Отделка', /^Фанера/)) add('warm', 'Утепление', 'plywood', r.qty, r.note);
  add('warm', 'Утепление', 'wIns', rf.vault.area + rf.atticPlan, `свод ${F1(rf.vault.area)} м² и перекрытие ${F1(rf.atticPlan)} м²`);
  const FLM = [[/^Праймер/, 'primerW'], [/^Гидроизоляция самоклеящаяся/, 'wpSA'], [/^ЭППС 50/, 'xps50'], [/^Плёнка ПЭ 200 мкм по ЭППС/, 'film'], [/^Демпферная лента/, 'damper'],
    [/^Стяжка/, 'screedX'], [/^Фибра/, 'fiberX'], [/^Нарезной шов/, 'cutX']];
  for (const r of fm.filter(q => q.grp === 'Пол по грунту')) {
    const mp = FLM.find(([re]) => re.test(r.name));
    if (!mp) continue;
    if (mp[1] === 'screedX') {
      add('warm', 'Пол', 'cement', Math.ceil(r.qty * 410 / 50), `${F1(r.qty)} м³ полусухой стяжки, цемент : песок ≈ 1 : 3,5 по массе`);
      add('warm', 'Пол', 'sandScr', r.qty * 0.95, 'модуль крупности 2,0–2,5, без глины');
      continue;
    }
    if (mp[1] === 'fiberX') { rows.push({ st: 'warm', grp: 'Пол', key: 'fiber', name: 'Фибра полипропиленовая', qty: r.qty, unit: 'кг', note: '', work: false }); continue; }
    if (mp[1] === 'cutX') { add('warm', 'Пол', 'cutJoint', r.qty, r.note); add('warm', 'Пол', 'wCut', r.qty, 'под перегородками ГКЛ, до их монтажа'); continue; }
    add('warm', 'Пол', mp[1], r.qty, r.note);
  }
  if (fd.o.base === 'prep') add('warm', 'Пол', 'wWpFloor', fd.prepA, '');
  add('warm', 'Пол', 'wXps', fd.xpsA, '');
  add('warm', 'Тёплый пол', 'pex16', uf.len / 1000 * 1.05, `${uf.n} петель, ${F1(uf.len / 1000)} м по трассам`);
  add('warm', 'Тёплый пол', 'eurocone', uf.n * 2, '');
  add('warm', 'Тёплый пол', 'clips', Math.ceil(uf.len / 1000 * 2.5 / 50) * 50, 'через 40 см');
  add('warm', 'Тёплый пол', 'wUfh', fd.roomA, '');
  add('warm', 'Пол', 'wScreed', fd.scrA, 'с проёмами и полосой под перегородками ГКЛ');
  // ---- отделка ----
  const HCe = ENV.h, extIn = 2 * ((W - 2 * T) + (H - 2 * T)) / 1000;
  const opA = os => sum(os.map(o => (o.b - o.a) * (o.kind === 'win' ? o.top - o.sill : o.top))) / 1e6;
  const extOps = ops.filter(o => o.outer), bearOps = ops.filter(o => L.walls.find(w => w.id === o.wall).bearing), partOps = ops.filter(o => !o.outer && !L.walls.find(w => w.id === o.wall).bearing);
  const gW = rf.gables.filter(g => g.outer), facadeA = 2 * (W + H) / 1000 * (rf.z.top - rf.z.belt0) / 1000 + sum(gW.map(g => g.area)) - opA(extOps);
  const lenB = sum(L.walls.filter(w => w.bearing).map(w => (w.dir === 'x' ? w.x1 - w.x0 : w.y1 - w.y0))) / 1000;
  const lenP = sum(L.walls.filter(w => !w.outer && !w.bearing && !w.vent).map(w => (w.dir === 'x' ? w.x1 - w.x0 : w.y1 - w.y0))) / 1000;
  const wallPart = 2 * (lenP * HCe - opA(partOps));
  const wallAll = extIn * HCe - opA(extOps) + rf.vault.gableW + rf.vault.gableXW + rf.vault.closure + 2 * (lenB * HCe - opA(bearOps)) + wallPart;
  const wallIn = wallAll - wallPart;                                 // штукатурка — по кладке; перегородки ГКЛ не штукатурят
  const perim = r => { let s = 0; for (let i = 0; i < r.poly.length; i++) { const a = r.poly[i], b = r.poly[(i + 1) % r.poly.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s / 1000; };
  const baths = L.rooms.filter(r => r.floor === 'tile');
  // плитка — по раскладке листа «Санузлы и кухня»: целые плитки и подрезка (из одной плитки — два куска), запас 5 %
  const wz = wzPlan(L), tf = WZP.ft[0] * WZP.ft[1] / 1e6;
  const tileBuyW = sum(wz.rooms.map(R => R.tile.m2)), tileW = sum(wz.rooms.map(R => R.tile.net)), nTileW = sum(wz.rooms.map(R => R.tile.buy));
  const wzF = wz.rooms.filter(R => R.floor), nTileF = sum(wzF.map(R => R.floor.buy)), tileBuyF = nTileF * tf;
  const apron = sum(wz.rooms.filter(R => R.kitchen).map(R => R.tile.net));
  add('finish', 'Фасад', 'facadeSys', facadeA, 'стены и фронтоны без окон');
  add('finish', 'Фасад', 'wFacade', facadeA, '');
  add('finish', 'Стены', 'plasterM2', wallIn, 'все стены изнутри, по ровной кладке на клею, с сеткой; в санузлах — тонкая цементная');
  add('finish', 'Стены', 'primerDeep', Math.ceil(wallIn * 0.2 / 10), 'по блоку перед штукатуркой, ~0,2 л на м²');
  add('finish', 'Стены', 'beacons', Math.ceil(wallIn / 25) + 2 * L.walls.reduce((s, w) => s + (w.outer ? w.openings.length : 0), 0), 'маяков нет: уголки на углы и откосы');
  add('finish', 'Стены', 'meshJoint', Math.ceil((2 * (W + H) / 1000 + 25) / 50), 'по верхнему поясу, перемычкам и стыкам с несущими стенами — штукатурка там не треснет');
  add('finish', 'Стены', 'wPlaster', wallIn, '');
  add('finish', 'Стены', 'paintSet', wallAll - tileW, 'по штукатурке и по ГКЛ');
  add('finish', 'Стены', 'wPaint', wallAll - tileW, '');
  {
    const G = fd.gkl.plan, Tg = G.T, gp = 'Перегородки ГКЛ';
    add('finish', gp, 'gklSheet', Tg.sheets, `по раскладке на ${F1(Tg.area)} м² перегородок: 2 слоя с каждой стороны, стыки на стойках, у дверей ${Tg.Lsheets} листов «Г»; лист 3000 режут на ${fmtR(G.sheetH)}`);
    add('finish', gp, 'gklSheetW', Tg.sheetsW, 'стороны санузлов и котельной — оба слоя');
    add('finish', gp, 'gklStud', Tg.studPcs, `${Tg.studs} стоек во всю высоту ${fmtR(G.studH)} и короткие над дверями; шаг 600, у стен и примыканий — свои`);
    add('finish', gp, 'gklGuide', Tg.guidePcs, `${F1(Tg.guideL)} м: низ и верх, перемычки над дверями`);
    add('finish', gp, 'gklUA', Tg.ua, 'по две на дверь, во всю высоту, с уголками к полу и балкам');
    add('finish', gp, 'gklWool', Tg.wool * 1.05, '50 мм в каркас 75 — остаётся зазор под кабели');
    add('finish', gp, 'gklTn25', Math.ceil(Tg.tn25 / 1000), `~${GKL.per.tn25} шт. на м² — первый слой`);
    add('finish', gp, 'gklTn35', Math.ceil(Tg.tn35 / 1000), `~${GKL.per.tn35} шт. на м² — второй слой`);
    add('finish', gp, 'gklDowel', Math.ceil(Tg.dowelsF * 1.1 / 100), `${Tg.dowelsF} шт. по развёрткам: не ближе ${GKL.keep} мм к трубам в стяжке, отверстие не глубже ${GKL.drill} мм`);
    add('finish', gp, 'gklDowelGB', Math.ceil(Tg.wallFix * 1.1), 'крайние стойки к кладке — через ≤ 1000 мм');
    add('finish', gp, 'gklScrewW', Math.ceil(Tg.topFix * 1.2 / 10) * 10, 'через пароизоляцию с лентой под ПН');
    add('finish', gp, 'gklTape', Math.ceil(Tg.tape / 30 * 1.05), `${F1(Tg.tape)} м по контуру каждой перегородки`);
    add('finish', gp, 'gklFug', Math.ceil(Tg.fug / 25), 'оба слоя: первый — заполнить, второй — с лентой');
    add('finish', gp, 'gklArm', Math.ceil(Tg.arm / 10) * 10, '');
    add('finish', gp, 'plywood18', Tg.boardA * 1.15, 'полосы между стойками под шкафы, раковины, коллекторы, сушитель, стекло душа — по развёрткам');
    add('finish', gp, 'lumber', (Tg.blockV + Tg.plateV) * 1.1, `${Tg.blocks} бобышек между балками над перегородками вдоль балок${Tg.plate.length ? ' и обвязка над котельной 100 × 150' : ''}`, 'Брус и доска — бобышки и обвязка над перегородками');
    add('finish', gp, 'wGkl', Tg.area, `${F1(Tg.len)} м перегородок, ${F1(Tg.area)} м² с одной стороны`);
  }
  add('finish', 'Стены', 'tileWall', tileBuyW, `по раскладке: ${nTileW} плиток ${WZP.wt[0]}×${WZP.wt[1]} на ${F1(tileW)} м² — санузлы до 2,4 м и фартук кухни ${F1(apron)} м²`);
  add('finish', 'Стены', 'wpCoat', Math.ceil((sum(baths.map(r => r.area)) + sum(baths.map(r => perim(r))) * 0.3 + 4) * 1.5), 'пол санузлов, 300 мм на стены, душевая зона до 2 м');
  add('finish', 'Стены', 'wTileW', tileW, '');
  const FIN = [[/^Керамогранит/, 'porcelain'], [/^Плитка — санузлы/, 'tileFloor'], [/^Ламинат/, 'laminate']];
  for (const r of fm.filter(q => q.grp === 'Покрытие пола')) {
    const mp = FIN.find(([re]) => re.test(r.name));
    if (!mp) continue;
    if (mp[1] === 'tileFloor' && nTileF) add('finish', 'Полы', 'tileFloor', tileBuyF, `по раскладке: ${nTileF} плиток ${WZP.ft[0]}×${WZP.ft[1]}, по обмазочной гидроизоляции`, r.name);
    else add('finish', 'Полы', mp[1], r.qty, r.note, r.name);
  }
  const fa = k => sum(fd.rooms.filter(r => k.includes(r.floor)).map(r => r.area)) + sum(fd.thr.filter(q => k.includes(q.floor)).map(q => q.area));
  add('finish', 'Полы', 'wTileF', fa(['stone', 'tech', 'tile']), '');
  add('finish', 'Полы', 'wLam', fa(['wood', 'closet']), '');
  const skirt = sum(L.rooms.filter(r => r.floor !== 'tile').map(perim)) - dIn.length * 0.8 * 2;
  add('finish', 'Полы', 'skirting', skirt * 1.05, '');
  add('finish', 'Полы', 'wSkirt', skirt, '');
  for (const r of rr('Отделка', /^Натяжной потолок/)) { add('finish', 'Потолки', 'stretch', r.qty, 'свод кухни-гостиной, по скатам'); add('finish', 'Потолки', 'wStretch', r.qty, ''); }
  for (const r of rr('Отделка', /^Короба прогонов/)) { add('finish', 'Потолки', 'purBox', r.qty, r.note); add('finish', 'Потолки', 'wPurBox', r.qty, ''); }
  for (const r of rr('Отделка', /^Потолки комнат/)) {
    // закладные: светильники, диффузоры и клапаны вентиляции, датчики и точки Wi-Fi на потолке — везде, кроме свода кухни
    const nE = S.elec.devices.filter(d => d.k === 'L' && d.room !== 'kitchen').length + vc('sup') + vc('ext') + S.smart.devices.filter(d => !d.face && d.room !== 'kitchen').length;
    add('finish', 'Потолки', 'stretchR', r.qty, `все помещения, кроме кухни-гостиной: ${r.qty} м² в ${L.rooms.filter(q => q.id !== 'kitchen').length} помещениях. Ставит фирма с тепловой пушкой — монтаж в строке работ, при «всё сами» его нужно прибавить; светильники — светодиодные`);
    add('finish', 'Потолки', 'stretchEmb', nE, 'ставят до полотна, крепят к обрешётке: светильники, диффузоры и клапаны вентиляции, датчики дыма, точки Wi-Fi');
    add('finish', 'Потолки', 'wStretchR', r.qty, 'фирма: замер после покраски стен, монтаж за день-два');
  }
  const fur = t => L.furniture.filter(f => f.t === t).length;
  add('finish', 'Сантехника', 'wc', fur('toilet'), '');
  add('finish', 'Сантехника', 'basin', fur('vanity'), '');
  add('finish', 'Сантехника', 'handbasin', fur('handbasin'), 'котельная');
  add('finish', 'Сантехника', 'tub', fur('tub'), '');
  add('finish', 'Сантехника', 'shower', fur('shower'), '');
  add('finish', 'Сантехника', 'sinkK', fur('sink'), 'кухонная мебель и техника — отдельно');
  add('finish', 'Сантехника', 'wFix', fur('toilet') + fur('vanity') + fur('handbasin') + fur('tub') + fur('shower') + fur('sink'), '');
  add('finish', 'Электрика чистовая', 'sock2', cnt('s2'), '');
  add('finish', 'Электрика чистовая', 'sock', cnt('s') + cnt('a'), 'обычные и под приборы');
  add('finish', 'Электрика чистовая', 'sockIP', cnt('ws'), 'санузлы и улица');
  add('finish', 'Электрика чистовая', 'switchD', cnt('sw'), '');
  add('finish', 'Электрика чистовая', 'outletT', cnt('out'), '');
  add('finish', 'Электрика чистовая', 'lampC', cnt('L'), '');
  add('finish', 'Электрика чистовая', 'lampW', cnt('lw'), '');
  add('finish', 'Электрика чистовая', 'lampOut', cnt('wl'), '');
  add('finish', 'Электрика чистовая', 'wElecFin', pts, '');
  // ---- снаружи ----
  const MAPO = [[/^Праймер/, 'primerW'], [/^Мастика/, 'mastic'], [/^ЭППС 50/, 'xps50'], [/^Клей-пена/, 'xpsGlue'], [/^Дюбель/, 'dowel'], [/^Сетка штукатурная/, 'meshGlue'],
    [/^Цокольная штукатурка/, 'plinthFin'], [/^Цокольный отлив/, 'plinthFlash'], [/^Разработка/, 'wExcav'], [/^Геотекстиль/, 'geo200'], [/^Песок/, 'sand'], [/^Плёнка/, 'film'],
    [/^Сетка 100/, 'mesh100'], [/^Бетон/, 'concOut'], [/^Деформационные/, 'joint'], [/^Дождеприёмник/, 'inlet'], [/^Труба наружная/, 'pvc110o'], [/^Отвод/, 'elbow110o'],
    [/^Тройник/, 'tee110o'], [/^Колодец-пескоуловитель/, 'stormWell'], [/^Труба дренажная/, 'drainPipe'], [/^Щебень/, 'gravel'], [/^Колодец смотровой/, 'drainWell'],
    [/^Колодец-накопитель/, 'drainPump'], [/^Мембрана/, 'memb'], [/^Электрод/, 'earthRod'], [/^Полоса/, 'earthStrip'], [/^Провод ПуГВ/, 'pugv16'], [/^ПГС/, 'pgs'],
    [/^Арматура/, 'reb10'], [/^Демпферная/, 'damper']];
  const GR = { 'ФБС и цоколь': 'Цоколь', 'Отмостка': 'Отмостка', 'Ливнёвка': 'Ливнёвка', 'Дренаж': 'Дренаж', 'Заземление': 'Заземление', 'Крыльцо': 'Крыльцо' };
  for (const r of fm.filter(q => GR[q.grp] && !/^Раствор/.test(q.name))) {
    const mp = MAPO.find(([re]) => re.test(r.name));
    if (mp) add('out', GR[r.grp], mp[1], r.qty, r.note, r.name);
  }
  add('out', 'Цоколь', 'wPlinth', fd.plinth.area, '');
  add('out', 'Отмостка', 'wBlind', fd.blind.area, '');
  add('out', 'Ливнёвка', 'wStorm', fd.storm.len / 1000, '');
  if (fd.drain) add('out', 'Дренаж', 'wDrain', fd.drain.len / 1000, '');
  add('out', 'Заземление', 'wEarth', 1, `${fd.earth.n} электрода, ~${Math.round(fd.earth.R)} Ом`);
  { const pw = (fd.porch.x1 - fd.porch.x0) / 1000, pdp = (fd.porch.yEnd - fd.porch.y0) / 1000, ptile = pw * pdp + pw * fd.porch.nSteps * fd.porch.rise / 1000;
    add('out', 'Крыльцо', 'porcelain', ptile * 1.1, 'площадка, проступи и подступенки', 'Керамогранит с насечкой — крыльцо');
    add('out', 'Крыльцо', 'wTileF', ptile, ''); }
  add('out', 'Крыльцо', 'canopy', 1, 'свес кровли площадку не закрывает');
  add('out', 'Крыльцо', 'wPorch', 1, '');
  { const sp = S.site, b = bioPick(L, fd.sec), T = 'Станция биоочистки';
    add('out', T, 'bioSt', 1, `${b.model}: ${F1(sp.q)} м³ в сутки; лоток входа на ${F1(b.inv / 1000)} м — корпус ${b.mod ? '«' + b.mod + '»' : 'стандартный'} ${F1(b.h / 1000)} м; «Пр» — сброс насосом, т. к. грунтовая вода стоит высоко`);
    { const stk = stationKit(L); add('out', T, 'pvc110o', stk.m.o110 || sp.inL / 1000, `дом — станция ${F1(sp.inL / 1000)} м, уклон ${Math.round(SITE.slope * 100)} %: ${stk.pipes.map(g => `${g.qty} × ${fmtL(g.l)} м`).join(', ')}`, 'Труба наружная ПВХ 110 — дом — станция'); }
    add('out', T, 'pnd32', sp.outL / 1000, 'напорный сброс очищенной воды в канаву; уклон к станции, чтобы вода стекала и не замерзала', 'Труба ПНД 32 — сброс очищенной воды');
    add('out', T, 'cab15', sp.cabL / 1000, 'отдельная линия от щита; в земле — в трубе ПНД', 'Кабель ВВГнг-LS 3×1,5 — питание станции');
    add('out', T, 'pnd63', sp.cabL / 1000, 'защитная труба кабеля питания', 'Труба ПНД 63 — кабель станции');
    add('out', T, 'sand', b.sand, `подушка ${SITE.st.base} мм и обсыпка ${SITE.st.pitGap} мм по кругу`, 'Песок — под станцию и в обсыпку (ЦПС)');
    add('out', T, 'cement', b.cem, 'обсыпка ЦПС 1 : 5 — держит корпус при высокой воде, чтобы не выдавило', 'Цемент — ЦПС обсыпки станции');
    add('out', T, 'wBio', 1, 'котлован с водоотливом, установка, обсыпка ЦПС с одновременным наливом воды в корпус, подключение и пуск');
  }
  // ---- прочее ----
  const trips = Math.ceil(e.belt.conc / 8) + Math.ceil(e.top.conc / 8) + (fd.o.base === 'prep' ? Math.ceil(fd.prepA * FND.prep / 1000 * 1.05 / 8) : 0) + Math.ceil((fd.blind.area * FND.blind.conc / 1000 + 1.5) / 8);
  add('misc', 'Доставка и аренда', 'mixerTrip', trips, 'пояс, верхний пояс, подбетонка, отмостка с крыльцом');
  add('misc', 'Доставка и аренда', 'delivery', 1, 'блоки, дерево, кровля, утеплители');
  add('misc', 'Доставка и аренда', 'plateRent', 6, 'песок под пол и отмостку');
  add('misc', 'Доставка и аренда', 'scaffold', 3, 'кладка, кровля, фасад');
  add('misc', 'Мусор и расходники', 'waste', 3, '');
  add('misc', 'Мусор и расходники', 'consum', 1, '');
  // несколько строк сметы по ключам, которых нет в каталоге: стяжка и фибра — по тоннам и кг
  return { rows, cover, sewer, wallIn, wallAll, facadeA, tileW, winA, pts };
}
ESTP.fiber = { name: 'Фибра полипропиленовая', unit: 'кг', p: 450 };
const F1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
// цены с учётом правок: p — материал, w — работа
function estPrice(key, ov) {
  const c = ESTP[key] || {}, o = (ov && ov[key]) || {};
  return { p: o.p != null ? o.p : c.p || 0, w: o.w != null ? o.w : c.w || 0 };
}
// итоги по этапам: материалы, работы (если этап отдан бригаде), запас
function estTotals(est, ov, crew, reserve = 0.07) {
  const st = {};
  for (const s of EST_STAGES) st[s.id] = { mat: 0, work: 0, workAll: 0 };
  for (const r of est.rows) {
    const pr = estPrice(r.key, ov), t = st[r.st];
    r.price = r.work ? pr.w : pr.p; r.sum = r.qty * r.price;
    if (r.work) { t.workAll += r.sum; if (crew[r.st]) t.work += r.sum; } else t.mat += r.sum;
  }
  const mat = sum(Object.values(st).map(q => q.mat)), work = sum(Object.values(st).map(q => q.work)), workAll = sum(Object.values(st).map(q => q.workAll));
  return { st, mat, work, workAll, reserve: (mat + work) * reserve, total: (mat + work) * (1 + reserve), rate: reserve };
}
// ==EST END==

// ==PLAN START==
/* ---------- План работ по этапам ----------
   Этапы, шаги и проверки — по модели дома. Сроки — ориентир для бригады 2–4 человека, пять рабочих дней в неделю.
   Погода — по средним месячным температурам Калининграда: бетон — в тепло, кладку и кровлю — без морозов,
   внутри — круглый год, когда закрыт контур. Деньги — из сметы с вашими ценами. */
const KGD_T = CLIMATE.month;                     // средние месячные — из того же СП 131.13330.2025, что и теплопотери
const PLAN_SEASON = {
  any: { t: -99, name: 'круглый год' },
  inside: { t: -99, name: 'внутри, с отоплением зимой' },
  mild: { t: 2, name: 'без морозов: март — ноябрь' },
  warm: { t: 7, name: 'в тепло: апрель — октябрь' },
  facade: { t: 12, name: 'летом: май — сентябрь' }
};
const PLAN_KIND = { do: 'Сделать', emb: 'Заложить заранее', chk: 'Проверить', buy: 'Заказать заранее', doc: 'Документы' };
const PLAN_DAY = 864e5;
const PEL = v => (Math.abs(v) < 0.5 ? '±0,000' : (v > 0 ? '+' : '−') + (Math.abs(v) / 1000).toFixed(3).replace('.', ','));

// этапы с шагами: тексты считаются по модели, фундаменту и выбору в смете (кровля, стоки, проходы в ФБС)
function planStages(L, fd, o = {}) {
  const cover = 'prof', sewer = 'bio', BP = bioPick(L, fd.sec);
  const e = L.sys.est, m = e.masonry, z = fd.z, hm = L.sys.heat, T = L.T;
  // блоки — по порядовке (с подрезкой и запасом 3 %), как в смете; без неё — по объёму +5 %
  const MP = typeof msPlanCached === 'function' ? msPlanCached(L, fd) : null;
  const bv = ws => sum(MP.blocks.filter(b => (ws === 'outer' ? b.w > 250 : ws.includes(b.w))).map(b => b.buy * MS.L * MS.H * b.w / 1e9));
  const v400 = MP ? bv('outer') : (m[0].v + sum(m.filter(q => q.gable && q.th > FBS.bearing).map(q => q.v))) * 1.05;
  const VBm = ventBlockMas(L, fd);
  const v250 = (MP ? bv([250]) : (m[1].v + sum(m.filter(q => q.gable && q.th <= FBS.bearing).map(q => q.v))) * 1.05) + (VBm ? VBm.vBuy : 0);
  const vAll = v400 + v250;
  const nBlk = MP ? sum(MP.blocks.map(b => b.buy)) : 0;
  const reb = MP ? MP.rebar.rows : [1, 5];
  const nWin = L.walls.flatMap(w => w.openings).filter(q => q.kind === 'win').length;
  const kiv = L.sys.vent.points.filter(p => ['sup', 'supW', 'ext', 'extW'].includes(p.kind)).length;
  const fm = foundMaterials(fd, L).rows;
  const sand = sum(fm.filter(r => r.grp === 'Пол по грунту' && /^Песок/.test(r.name)).map(r => r.qty));
  const wool = sum(L.sys.roof.mat[cover].rows.filter(r => /^Минвата/.test(r.name)).map(r => r.qty));
  const wallIn = o.wallIn || 320;
  const drill = Array.isArray(o.drill) && o.drill.length ? o.drill : ['К1', 'К2', 'В1', 'Э1'];
  const beltSl = Array.isArray(o.beltSleeves) ? o.beltSleeves : ['В2'];
  const prep = fd.o.base === 'prep', G = fd.gkl.plan;
  const step = (id, k, t, n, link) => ({ id, k, t, n, link: link || null });
  const S = [];
  S.push({ id: 'prep', name: 'Подготовка', short: 'Подготовка', what: 'документы, шурф, площадка, заказы', season: 'any', wd: 10, after: [],
    links: [{ to: 'fd', v: 'calc', t: 'Фундамент: расчёт' }, { to: 'view', v: 'site', t: 'Участок' }],
    steps: [
      step('prep.notice', 'doc', 'Уведомление о планируемом строительстве', 'Через Госуслуги или администрацию: параметры дома и схема на участке. Ответ — до 7 рабочих дней. Без уведомления дом можно зарегистрировать и по упрощённому порядку — до 1 марта 2031 года по техплану и документу на землю (ст. 70 закона 218-ФЗ: участок ИЖС или ЛПХ в границах населённого пункта), но уведомление заранее снимает вопросы об отступах и параметрах дома.'),
      step('prep.pit', 'do', 'Шурф у угла до подошвы ФБС', 'Сделан: подушка под блоками есть, шириной 900 мм — она учтена в «Фундамент и пол → Расчёт»; вода после дождя уходит за полдня, грунтовые низко — дренаж не нужен. Весной, после дождей, посмотреть ещё раз: от воды зависят дренаж и очистка стоков.', { to: 'fd', v: 'calc' }),
      step('prep.levels', 'chk', 'Отметки и диагонали лент', `Нивелиром — верх ФБС по углам и через 2 м. Диагонали ${F1(fd.diag / 1000)} м ± 20 мм.`, { to: 'fd', v: 'plan' }),
      step('prep.site', 'do', 'Площадка', `Подъезд для миксера и манипулятора, место под ~${Math.ceil(vAll / 1.8)} поддонов блока, контейнер под мусор.`),
      step('prep.water', 'do', 'Вода на стройку', 'Из скважины (насос стоит у соседа) — для раствора, проливки песка и ухода за бетоном. Сдать воду на анализ: от него зависит водоподготовка на вводе в дом (железо, жёсткость).'),
      step('prep.blocks', 'buy', 'Пеноблок', `${nBlk ? `${fmtR(nBlk)} блоков${VBm ? ` и ещё ${VBm.pcs} на вентблок котельной` : ''}, ` : ''}${F1(vAll)} м³ — по порядовке, с подрезкой и запасом 3 %. Наружные стены — в один блок 600×300×${T}, он весит ${Math.round(0.18 * T * 0.5)}–${Math.round(0.18 * T * 0.625)} кг: на подаче нужен второй человек, у каменщика — захват. Блок набирает прочность 28 суток — берите выдержанный. Класс прочности — не ниже ${MSC.rec} по паспорту партии: D500 — это плотность, а не прочность. Покупайте напрямую у завода, зимой или ранней весной — с ценой, зафиксированной в договоре, и доставкой одним-двумя рейсами. Под клей-пену геометрия ±1–2 мм: промерьте рулеткой 5–10 блоков с поддона; пена — с документом производителя на несущую кладку.`, { to: 'ms', v: 'mat' }),
      step('prep.crews', 'buy', 'Своими силами: люди и инструмент', 'Работы — сами с друзьями: на кладку блока 300 нужны двое (подача и укладка), на кровлю — трое. Инструмент — купить или взять в аренду: лазерный нивелир, пила и рубанок по газобетону, захват, миксер, виброплита, леса. Сроки плана — для бригады из 2–4 человек: своими силами по выходным закладывайте в 2–3 раза больше. Щит после сборки — проверка электролабораторией.')
    ] });
  S.push({ id: 'zero', name: 'Нулевой цикл', short: 'Нулевой цикл', what: 'ленты ФБС, армопояс, сети под полом, песок' + (prep ? ', подбетонка' : ''), season: 'warm', wd: 15, waitAfter: 3, after: ['prep'],
    links: [{ to: 'fd', v: 'plan', t: 'План фундамента' }, { to: 'fd', v: 'n1', t: 'Узел у стены' }, { to: 'sheet', v: 'sec', t: 'Гильзы' }],
    steps: [
      step('zero.joints', 'do', 'Заделать пустые швы ФБС', 'Раствором М150 снаружи и по верху лент — до армопояса.'),
      step('zero.drill', 'do', 'Проходы в ФБС', `Алмазное бурение: ${drill.join(', ')}. Места и отметки — в разделе «Проходы через ленты»; шов между блоками и край блока обходите.`, { to: 'sheet', v: 'sec' }),
      ...(beltSl.length ? [step('zero.sleeves', 'emb', 'Гильзы в опалубку пояса', `${beltSl.join(', ')} — до заливки, арматуру обвести вокруг.`, { to: 'sheet', v: 'sec' })] : []),
      step('zero.belt', 'do', 'Армопояс по ФБС', `Несъёмная опалубка ЭППС, ${e.belt.anchors} анкеров в ФБС, 4 Ø12 и хомуты Ø6 через 400, бетон В20 — ${F1(e.belt.conc)} м³ одной заливкой. Верх ${PEL(z.beltTop)} ± 5 мм.`, { to: 'fd', v: 'n1' }),
      step('zero.beltchk', 'chk', 'Перед заливкой пояса', 'Верх опалубки по нивелиру, защитный слой 30 мм на фиксаторах, гильзы на месте — всё сфотографируйте с рулеткой.'),
      step('zero.cure', 'do', 'Уход за бетоном 7 суток', 'Поливать и держать под плёнкой, в жару — дважды в день. Кладку начинают не раньше чем через 7 суток.'),
      step('zero.sewer', 'do', 'Канализация под полом', 'Лежаки Ø110 и Ø50 с уклоном 2–3 %, выпуск через гильзу, трап в котельной; выводы заглушить.', { to: 'view', v: 'nets' }),
      step('zero.sewerchk', 'chk', 'Проливка канализации', 'Пролить водой каждый вывод до засыпки и снять трассы на видео с рулеткой — потом их не найти.'),
      step('zero.inlets', 'do', 'Ввод воды и кабеля', (v1 => `ПНД 32 в утеплителе на глубине ${F1(SITE.waterDepth / 1000)} м${v1 && Math.abs(v1.shift) > 0.5 ? ` — у дома за 1–1,5 м до стены поднять к проходу В1: там ${String((Math.round(v1.fromGround / 10 + 1e-6) / 100).toFixed(2)).replace('.', ',')} м от земли, участок в утеплителе` : ''}, кабель в ПНД 63 на 0,7 м — через проходы; торцы гильз загерметизировать.`)(typeof secFit === 'function' && fd && fd.sec ? secFit(L, fd.sec).byId['В1'] : null), { to: 'sheet', v: 'sec' }),
      step('zero.sand', 'do', 'Песок внутри лент', `Снять растительный слой, геотекстиль, песок слоями по 150–200 мм с проливкой и виброплитой до ${PEL(z.prepBot)} — около ${F1(sand)} м³.`, { to: 'fd', v: 'plan' }),
      prep ? step('zero.prep', 'do', 'Подбетонка — черновой пол', `${FND.fc.cls} (${FND.fc.mark}), ${FND.prep} мм по маякам в каждой ячейке между лентами, сплошной плитой без арматуры, верх ${PEL(z.xpsBot)} ± 5 мм — от него считается весь пирог пола. Неделю — под плёнкой. Это не стяжка: стяжка с тёплым полом ляжет сверху, по ЭППС, — ${FND.xpsTop - FND.fin.tile} мм под плитку и ${FND.xpsTop - FND.fin.wood} мм под ламинат.`, { to: 'fd', v: 'plan' })
        : step('zero.prep', 'do', 'Песок под утеплитель', `Выровнять по уровню ±5 мм на отметке ${PEL(z.xpsBot)} и пролить.`, { to: 'fd', v: 'plan' }),
      step('zero.prepchk', 'chk', prep ? 'Горизонт подбетонки' : 'Горизонт песка', '±5 мм на 2 м — от этого зависит толщина стяжки.'),
      ...(fd && fd.winter && !fd.winter.ok ? [step('zero.winter', 'chk', 'Если зимовать без стен', `Без веса дома ленты держат пучение с запасом ×${String((Math.floor(fd.winter.kB * 100) / 100).toFixed(2)).replace('.', ',')} — меньше единицы. На зиму: ЭППС 50–100 по грунту у лент снаружи полосой ~1 м, пазухи засыпаны, вода отведена; весной — нивелиром по верху пояса.`, { to: 'fd', v: 'calc' })] : [])
    ] });
  S.push({ id: 'walls', name: 'Коробка', short: 'Коробка', what: 'кладка, перемычки, верхний пояс, фронтоны; перегородки ГКЛ — после стяжки', season: 'mild', wd: Math.ceil(vAll / 2.8) + 6, waitAfter: 7, after: ['zero'],
    links: [{ to: 'ms', v: 'rows', t: 'Порядовка' }, { to: 'ms', v: 'mat', t: 'Ведомость кладки' }, { to: 'sheet', v: 'mark', t: 'Разметка проёмов' }, { to: 'roof', v: 'gables', t: 'Фронтоны' }],
    steps: [
      step('walls.wp', 'do', 'Отсечная гидроизоляция', 'Рулонная в два слоя по поясу на мастике без растворителя, не наплавлять: по бокам пояса — ЭППС опалубки. С напуском на стороны — внутри поверх края гидроизоляции пола.'),
      step('walls.row1', 'do', 'Первый ряд — на раствор', 'По нивелиру от самого высокого угла: этот ряд задаёт всю кладку. Углы и проёмы — первыми; раскладка блоков — по порядовке ряда 1.', { to: 'ms', v: 'rows' }),
      step('walls.mas', 'do', 'Наружные и несущие стены', `${F1(v400)} м³ наружных ${T} мм и ${F1(v250)} м³ несущих 250 мм. Стены — в один блок; несущие примыкают к наружным встык, по две связи в шов через ряд. Армирование Ø8 в штробах: ряды ${reb.join(' и ')} и ряд под окнами. ${MP ? (MP.rowsW[MP.rowsW.length - 1].cut ? `${MP.rowsW.length} рядов, последний — доборный ${fmtR(MP.rowsW[MP.rowsW.length - 1].h)} мм.` : `${MP.rowsW.length} рядов целыми блоками, без доборного; потолок комнат — ${PEL(L.sys.roof.z.ceil)}.`) : ''}${VBm ? ` Вентблок в котельной — из того же блока 250, ${F1(VBm.len / 1000)} м вдоль стены кухни, от ${fd.o.base === 'prep' ? 'подбетонки' : 'основания пола'} до потолка: ${VBm.ch} канала — оцинкованные трубы Ø${VBm.chD}, обложенные блоком, в ${Object.values(L.sys.vent.block.x).map(x => Math.round(x - VBm.x0)).join(', ')} мм от западной стены — точно под просветами стропил; к западной стене — связи в шов через ряд.` : ''}`.trim(), { to: 'ms', v: 'el' }),
      step('walls.open', 'emb', 'Проёмы по разметке', 'Окна, двери и вентканалы — по листу «Разметка»; высоты считают от чистого пола ±0,000, а не от пояса.', { to: 'sheet', v: 'mark' }),
      step('walls.air', 'emb', 'Отверстие под воздух к печи', `Ø${L.sys.heat.stove.air.d} в северной стене у пола, за печью; снаружи — решётка с сеткой.`, { to: 'st', v: 'plan' }),
      step('walls.lint', 'do', 'Перемычки 2ПБ', `Опирание не меньше 250 мм. В наружной стене — ${lintN(T)} перемычки по 120 вплотную от внутренней грани и ЭППС ${T - 120 * lintN(T)} снаружи заподлицо с кладкой: ${lintN(T)} × 120 + ${T - 120 * lintN(T)} = ${T} мм.`, { to: 'ms', v: 'mat' }),
      step('walls.top', 'do', 'Верхний пояс', `Опалубка из доски. По наружным стенам — бетон ${T - 100} мм и вкладыш ЭППС 100 (два слоя по 50) снаружи, по несущим — во всю толщину 250. 4 Ø10, хомуты Ø6 — по развёрткам стен: над проёмами и по ${TOPB.over} за края шаг не больше ${TOPB.s}, над глухой кладкой — не больше ${TOPB.s0}; бетон В20 — ${F1(e.top.conc)} м³.${(lt => (lt && lt.props.length ? ` Под перемычками ${lt.props.map(r => (r.id === 'проём' ? 'проёма в гардероб' : r.id)).join(', ')} — стойки на время бетонирования, снимать — когда бетон пояса наберёт ~70 % прочности: при +20 °C около недели, при +5…+10 °C — 2–3 недели; проверить образцами или прибором.` : ''))(typeof lintelCheck === 'function' ? lintelCheck(L) : null)}`),
      step('walls.studs', 'emb', 'Шпильки М12 под Мауэрлат', 'Шаг 1 м — при заливке верхнего пояса, потом их не поставить.', { to: 'roof', v: 'rafters' }),
      step('walls.gables', 'do', 'Фронтоны', `По развёртке фронтона: косые блоки — по шаблону уклона, Ø8 в каждом третьем ряду; на западном и внутреннем — по три пятки В15 под прогоны, на восточном — одна, и под ней дверца: перемычка дверцы монолитная, одним бетоном с пяткой, опирание по 250, 2 Ø12 снизу, хомуты по сечению перемычки; на наружных фронтонах пятки и перемычка — шириной ${T - 100}, по бокам пластины блока 50 мм как несъёмная опалубка, на внутреннем пятки — во всю толщину, а под коньком — со ступенью${(s => (s ? ` ${Math.round(s.h)} мм` : ''))((L.sys.roof.pads.find(p => p.step) || {}).step)} на восточной половине: туда ляжет прогон чердака; шпильки М16 — при заливке. Над каждой пяткой — гнездо под прогон: прогон и по ${MS.purGap} мм с боков, до верха фронтона; блоки по бокам — подрезанные по гнезду, без пустот.`, { to: 'roof', v: 'gables' }),
      step('walls.chk', 'chk', 'Приёмка коробки', 'Вертикаль углов, диагонали, горизонт верхнего пояса ±5 мм; плоскость стен правилом 2 м — не больше ±3 мм, иначе тонкая штукатурка не ляжет; размеры проёмов — сверить с ведомостью кладки, по ним заказывают окна.', { to: 'ms', v: 'mat' }),
      step('walls.wood', 'buy', 'Пиломатериал для кровли', `${F1(L.sys.roof.mat[cover].vWood)} м³ по раскрою: ${L.sys.roof.mat[cover].cut.secs.map(q => `${q.name.toLowerCase()} — ${q.order.map(o => `${o.n} × ${F1(o.L / 1000)} м`).join(' и ')}`).join('; ')}, плюс брусок. Привезти за 2–3 недели до кровли: антисептик и просушка под навесом. Брать на пилораме или базе напрямую, весь объём одним заказом.`, { to: 'roof', v: 'cut' }),
      step('walls.win', 'buy', 'Окна — замер и заказ', 'Замер по готовым проёмам; изготовление 2–3 недели — заказывайте сразу после кладки.')
    ] });
  S.push({ id: 'roof', name: 'Кровля', short: 'Кровля', what: 'стропила, перекрытие, профнастил, водосток', season: 'mild', wd: 20, after: ['walls'],
    links: [{ to: 'roof', v: 'plan', t: 'План кровли' }, { to: 'roof', v: 'rafters', t: 'Стропила' }, { to: 'roof', v: 'cut', t: 'Раскрой досок' }, { to: 'roof', v: 'mat', t: 'Ведомость' }],
    steps: [
      step('roof.ml', 'do', 'Мауэрлат и прогоны', `Мауэрлат — на шпильки по гидроизоляции; ${`три прогона свода из досок ${PUR.t}×${L.sys.roof.purS[0].h} — сшить на земле: доски на ребро, гвозди ${PUR.nail.d}×${PUR.nail.l} в два ряда через ${PUR.nail.s} в шахматном порядке, пакет из ${L.sys.roof.purS[0].n} — ещё шпильки М12 через ${PUR.bolt}; доски сухие, целые, без стыков —`} и прогон чердака — сверху в гнёзда фронтонов, на пятки по гидроизолу в 2 слоя, на шпильки М16. Мауэрлат и прогоны выходят за фронтоны на ${fmtR(ROOF.over)} — на эти выпуски лягут крайние стропила свесов. Зазоры ${MS.purGap} мм в гнёздах — минвата; снаружи — лента ПСУЛ, со стороны свода — пароизоляционная, внахлёст на пароизоляцию.`, { to: 'roof', v: 'gables' }),
      step('roof.raft', 'do', 'Стропила и балки перекрытия', `Сечения и шаг — по чертежу стропил, длины деталей и стыки — по раскрою; под каждой стойкой — тройная балка во всю длину, стойка — точно над ней. Торцы балок перекрытия на Мауэрлате выше плоскости стропил — верхний угол срезать по скату: ${Math.round(L.sys.roof.jCut.d / 5) * 5} мм на торце, на длине ${Math.round(L.sys.roof.jCut.len / 10) * 10} мм. Свесы фронтонов: крайние стропила — на выпусках Мауэрлата и прогонов, к стропилу над фронтоном — вставки 50×200, по 4 на скат. Над стеной кухни и котельной — каркас 50×100 через 600 до бокового прогона, под прогоном зазор ${MS.gap} мм (он прогибается) — минвата; со стороны чердака котельной по каркасу и прогону — бруски 50×50 поперёк через 600, под наружный слой ваты. Антисептик — до монтажа, торцы — дважды.`, { to: 'roof', v: 'cut' }),
      step('roof.gkl', 'emb', 'Опоры под верх перегородок ГКЛ', `Сразу с балками: ${G.T.blocks} бобышек ${ROOF.joist.b} × ${ROOF.joist.h} между балками над перегородками, которые идут вдоль балок (через ${GKL.step} мм)${G.T.plate.length ? '; над стеной кухни и котельной — обвязка 100 × 150 от западной стены до несущей: на неё встанет стенка свода, к ней — верх перегородки' : ''}. Места — на развёртках каркаса.`, { to: 'ms', v: 'gkl' }),
      ((sp, pc) => step('roof.chim', 'emb', 'Проём под дымоход', pc && pc.trim ? `Стропило над печью вырезать, концы — на два ригеля ${ROOF.raft.b}×${ROOF.raft.h} в ${STP.gap} мм от трубы: проём ${sp.box.a} × ${sp.box.a} мм.` : `Между стропилами — не меньше ${STP.gap} мм до дерева; проём ${sp.box.a} × ${sp.box.a} мм.`, { to: 'st', v: 'plan' }))(stPlan(L, cover), L.sys.roof.pens.find(p => p.id === 'chim')),
      ((W2) => step('roof.memb', 'do', 'Мембрана и обрешётка', `Мембрана нахлёстом 150 мм; контробрешётка 50×50 — саморезами ${W2.cb.screwD}×100 через ${W2.cb.screwS} в стропило (гвозди по расчёту на отрыв ветром не держат); обрешётка 25×100 через 350 — по два гвоздя на перекрестье, в полосе ${fmtR(RW.edge)} мм у карнизов, торцов и конька — саморезом ${String(W2.bat.screwD).replace('.', ',')}×70. Над стенами — сплошная доска под кронштейны снегозадержателей.`, { to: 'roof', v: 'calc' }))(RW),
      step('roof.br', 'emb', 'Кронштейны водостока', 'Длинные — до покрытия, на обрешётку; короткие — потом на лобовую доску.'),
      step('roof.pens', 'emb', 'Проходы через кровлю', 'Дымоход печи с разделкой, выходы вентиляции и фановый стояк — ставят сразу с покрытием, не врезают потом.', { to: 'roof', v: 'plan' }),
      step('roof.cover', 'do', 'Профнастил', `Саморезы 4,8 × 35 с шайбой в нижнюю волну: в полосе ${fmtR(RW.edge)} мм у карнизов, торцов и конька — в каждую волну, в середине — через волну; конёк — на вентилируемый уплотнитель; на карнизе — металлическая лента-сетка и нижний профильный уплотнитель в волны (от птиц и ос).`, { to: 'roof', v: 'calc' }),
      step('roof.eave', 'do', 'Лобовые доски и подшивка свесов', 'Лобовая доска 25×140 по торцам стропил на карнизах и фронтонах — по шнуру, окрасить до монтажа; карниз — коробом: брусок 40×50 вдоль стены и от каждого стропила, софит с перфорацией — продух чердака; на фронтонных свесах софит прямо по стропилам. До софита — полоса стальной сетки 5 мм от стены до бруска: мыши и крысы не пролезут на чердак.', { to: 'roof', v: 's1' }),
      step('roof.gut', 'do', 'Водосток и снегозадержатели', 'Четыре стояка по углам, желоб с уклоном 3–5 мм на метр к воронкам. Снегозадержатели — по обоим карнизам над стенами: профнастил гладкий, снег сходит пластом; кронштейны — через волну в сплошную доску обрешётки.', { to: 'roof', v: 'calc' }),
      step('roof.safe', 'do', 'Заземление кровли и лестница к трубе', 'Профнастил сам принимает молнию — его надо только заземлить: два токоотвода из проволоки Ø8 по диагонали дома (северо-западный и юго-восточный углы), по стене на держателях; северо-западный — в контур у котельной, юго-восточный — в свои два электрода по 3 м; разъём для замера в 0,3 м над землёй, не больше 10 Ом. К трубе — стеновая лестница на северном фасаде, кровельная по скату и мостик у трубы: кронштейны — в сплошную доску обрешётки, через лист с уплотнителем.', { to: 'roof', v: 'calc' }),
      step('roof.attic', 'do', 'Дверца на чердак и продухи', `Дверца 600×800; решётки с сеткой во фронтонах — над котельной ${AV.gW[0]}×${AV.gW[1]}, на восточном 2 × ${AV.gE[0]}×${AV.gE[1]}; софит по карнизам — перфорированный, не меньше ${AV.soffit} см² на метр. У карниза утеплитель перекрытия не доводить до мембраны: бортик и зазор 50 мм — так воздух проходит на чердак (СП 17.13330, п. 4.4: не меньше 1/300 проекции кровли).`, { to: 'roof', v: 'calc' }),
      step('roof.chk', 'chk', 'Приёмка кровли', 'После первого сильного дождя — осмотреть чердак у проходов и на свесах.')
    ] });
  S.push({ id: 'open', name: 'Окна и входная дверь', short: 'Окна', what: 'закрыть контур — дальше можно работать внутри и зимой', season: 'any', wd: 4, after: ['roof'], minAfter: [['walls', 21]],
    links: [{ to: 'sheet', v: 'mark', t: 'Разметка проёмов' }],
    steps: [
      step('open.win', 'do', 'Монтаж окон', `${nWin} окон по ГОСТ 30971: снаружи паропроницаемая лента, изнутри пароизоляционная, между ними пена. Защитную плёнку с профиля снимите в первые недели.`),
      step('open.sills', 'do', 'Отливы', 'Сразу с окнами; подоконники и откосы — после штукатурки.'),
      step('open.door', 'do', 'Входная дверь', 'Сразу финальную; полотно и короб — в плёнке до конца отделки.'),
      step('open.chk', 'chk', 'Приёмка окон', 'Отклонение от вертикали — не больше 1,5 мм на метр; створки не открываются сами, уплотнители прижаты.')
    ] });
  S.push({ id: 'mep', name: 'Черновые сети', short: 'Сети', what: 'электрика, слаботочка, вода, котельная, вентиляция', season: 'inside', wd: 15, after: ['open'],
    links: [{ to: 'el', v: 'sch', t: 'Схема щита' }, { to: 'el', v: 'wire', t: 'Подключение щита' }, { to: 'el', v: 'cab', t: 'Кабельный журнал' }, { to: 'lv', v: 'wire', t: 'Слаботочный щит' }, { to: 'sheet', v: 'elec', t: 'Электрика' }, { to: 'view', v: 'nets', t: 'Схема сетей' }, { to: 'sheet', v: 'water', t: 'Вода и канализация' }, { to: 'floor', v: 'collector', t: 'Коллектор' }],
    steps: [
      step('mep.elec', 'do', 'Электрика', `${L.sys.elec.groups.length} линий, штробы, подрозетники и кабели по кабельному журналу; ввод ${L.sys.elec.input} кВт. По чердаку и над потолком свода — только в стальных трубах (перекрытие и свод деревянные), коробки — металлические, на балках у люка; в стенах — в штробе. К ${G.T.boxes} точкам на перегородках ГКЛ — кабель с запасом 1,5 м сверху, у оси будущей перегородки: в каркас его заведут при её монтаже. Кабель метить на обоих концах — W1…W${L.sys.elec.groups.length}.`, { to: 'el', v: 'cab' }),
      step('mep.panel', 'do', 'Сборка щита', typeof elecPanel === 'function' ? (q => `Корпус на ${q.box.m} модулей, накладной в котельной; аппараты по рейкам — по листу «Сборка щита», ${q.used} модулей; провода — по листу «Подключение», без скруток: фазы раздаёт кросс-модуль. Маркировка линий — как в кабельном журнале.`)(elecPanel(L)) : 'По однолинейной схеме.', { to: 'el', v: 'din' }),
      step('mep.lv', 'do', 'Слаботочка', typeof lvPanel === 'function' ? (q => `UTP cat.5e звездой, ${Math.ceil(q.utp / 5) * 5} м: свой кабель к каждой камере, точке Wi-Fi, домофону и розетке RJ45, по кабельному журналу слаботочки; бирки ${q.runs[0].id}…${q.runs[q.runs.length - 1].id} — на обоих концах. Шкаф 6U — рядом с электрощитом, сборка — по листу «Слаботочный щит».`)(lvPanel(L)) : 'UTP к камерам, точкам Wi-Fi и розеткам RJ45, кабель к домофону; слаботочный щит — рядом с электрощитом.', { to: 'lv', v: 'cab' }),
      step('mep.water', 'do', 'Вода и канализация к приборам', 'Два коллектора воды: в котельной — кухня, стиральная, рукомойник; за тумбой раковины в санузле с ванной — приборы обоих санузлов. Между ними — холодная и горячая PEX 25 через гильзу В2, от коллекторов к каждому прибору — своя PEX 20 в гофре. Опрессовка до стяжки; выводы канализации — на нужной высоте, ревизия стояка и прочистки — по листу «Вода и канализация».', { to: 'sheet', v: 'water' }),
      step('mep.boiler', 'do', 'Котельная', `По схемам котельной: электрокотёл ${hm.ekKW} кВт без встроенного насоса и бака — на вентблоке, анкеры только между каналами (разметка на грани блока); группа безопасности 3 бар и аварийный термостат 55 °C, расширительный бак ${boilerRoom(L).tankH} л, фильтр с магнитом и насос на обратке, подпитка через обратный клапан рядом с баком; заполнить холодную систему до ${String(boilerRoom(L).pFill).replace('.', ',')} бар; коллектор тёплого пола на ${hm.ufh.n} петель с перепускным клапаном; водонагреватель ${hm.dhw.litres} л — напольный, в углу у вентблока: обратный и предохранительный клапан по паспорту, диэлектрические муфты; сброс котла и бака — воронками с разрывом струи, трубой 32 в стяжке в трап.`, { to: 'sheet', v: 'boiler' }),
      step('mep.vent', 'do', 'Вентиляция', `Рекуператор под потолком холла, решётки забора и выброса во фронтоне, воздуховоды по чердаку к ${kiv} точкам притока и вытяжки — до утепления потолка; конденсат — в канализацию санузла. Питание — своя линия ${(g => g ? 'W' + g.n : '')(L.sys.elec.groups.find(g => g.key === 'mvhr'))} (3×1,5, дифавтомат C10) через ремонтный выключатель под коробом; от установки к пульту на стене холла — кабель пульта в гофре. Пароизоляцию у проходов — на ленту.`, { to: 'sheet', v: 'vent' }),
      step('mep.emb', 'emb', 'До штукатурки', 'Гофры к датчикам пола термостатов; кабели к котлу, водонагревателю, кондиционерам (с дренажом), камерам и уличным светильникам.'),
      step('mep.bond', 'emb', 'Уравнивание потенциалов в санузлах', 'В каждом санузле — коробка с шиной (КУП). К ней: провод ПуГВ 1×4 от шины PE щита, PE розеток санузла, корпус электрополотенцесушителя, стальная ванна или поддон, металлический трап и смесители на металлических трубах. Пластиковые трубы не подключают. Обязательно по ПУЭ 7.1.88 — провода заложить до плитки.'),
      step('mep.megger', 'chk', 'Проверка электрики', 'Прозвонка групп и мегаомметр при 500 В — не меньше 1 МОм (ГОСТ Р 50571.16, табл. 6.1); маркировка автоматов в щите.'),
      step('mep.press', 'chk', 'Опрессовка воды', 'Давлением в 1,5 раза выше рабочего (обычно 6–9 бар), 30 минут без падения; до стяжки трубы стоят под давлением.'),
      step('mep.photo', 'chk', 'Фото и видео всех трасс', 'С рулеткой от углов — до штукатурки и стяжки. Самая полезная бумага на будущий ремонт.')
    ] });
  S.push({ id: 'plaster', name: 'Штукатурка', short: 'Штукатурка', what: 'тонкий слой по кладке без маяков и откосы — мокрый процесс до стяжки; перегородки ГКЛ не штукатурят', season: 'inside', wd: Math.ceil(wallIn / 40) + 2, waitAfter: 10, after: ['mep'],
    links: [],
    steps: [
      step('plaster.prime', 'do', 'Грунт и проверка плоскости', 'Пеноблок сильно впитывает — грунт глубокого проникновения в два слоя. Правилом 2 м по всем стенам: до ±3 мм — тонкий слой без маяков; где больше — сначала выровнять это место.'),
      step('plaster.walls', 'do', 'Штукатурка стен', `~${F1(wallIn)} м² тонкослойной гипсовой 5–7 мм, без маяков, с сеткой; в санузлах и котельной — тонкой цементной.`),
      step('plaster.slopes', 'do', 'Откосы окон', 'По пароизоляционной ленте окна, с уголком.'),
      step('plaster.chk', 'chk', 'Приёмка штукатурки', 'Плоскость ±3 мм на 2 м, углы 90° — под плитку и мебель.'),
      step('plaster.dry', 'do', 'Просушка 1–2 недели', 'С проветриванием, зимой — электрообогревом: газовая пушка добавляет в дом воду.')
    ] });
  S.push({ id: 'floor', name: 'Утепление и пол', short: 'Пол', what: 'свод и перекрытие, ЭППС, тёплый пол, стяжка', season: 'inside', wd: 12, waitAfter: 3, after: ['plaster'],
    links: [{ to: 'fd', v: 'lv', t: 'Уровни пола' }, { to: 'floor', v: 'all', t: 'Петли тёплого пола' }, { to: 'fd', v: 'n1', t: 'Пирог пола' }, { to: 'roof', v: 's1', t: 'Разрез 1-1' }],
    steps: [
      step('floor.ceil', 'do', 'Утепление свода и перекрытия', `Минвата ${F1(wool)} м³: в своде — 200 между стропилами и 50 поперёк по брускам, на чердаке — 200 между балками и 50 сверху; фронтон кухни — 100 мм со стороны чердака под ветрозащитой; стенка над котельной — 100 в каркасе и 50 снаружи. Торцы ваты свода над стенкой — закрыть ветрозащитой. Пароизоляция снизу с проклейкой стыков; на перекрытии комнат её прижимает обрешётка 25 × 100 поперёк балок через 400 — она же держит вату и закладные натяжного потолка. Под светильники свода — закладные по плану света, до пароизоляции.`, { to: 'roof', v: 's1' }),
      prep ? step('floor.wp', 'do', 'Гидроизоляция пола', 'Праймер на водной основе и самоклеящийся слой по подбетонке — без горелки: по бокам поясов ЭППС опалубки. У поясов — вверх по ЭППС и на 100 мм на верх пояса, под отсечную.', { to: 'fd', v: 'n1' })
        : step('floor.wp', 'do', 'Плёнка по песку', 'ПЭ 200 мкм внахлёст 200 мм, стыки проклеить.'),
      step('floor.xps', 'do', 'ЭППС 2 × 50 мм', `Вразбежку, верх ${PEL(z.xpsTop)}; плёнка и демпферная лента по стенам и в проёмах — по наружным и несущим; под будущими перегородками ГКЛ ЭППС и стяжка сплошные.`, { to: 'fd', v: 'n1' }),
      step('floor.ufh', 'do', 'Трубы тёплого пола', `${hm.ufh.n} петель, ${Math.round(hm.ufh.len / 1000)} м по раскладке; радиус изгиба — не меньше пяти диаметров.`, { to: 'floor', v: 'all' }),
      step('floor.press', 'chk', 'Опрессовка тёплого пола', '6 бар 24 часа; стяжку льют, пока трубы под давлением.'),
      step('floor.beacons', 'chk', 'Маяки по нивелиру', `От линии +1,000 на стенах: верх маяков ${PEL(-FND.fin.stone)} под плитку и керамогранит, ${PEL(-FND.fin.wood)} под ламинат — покрытия разной толщины сойдутся на ±0,000, без порогов. В котельной — воронка к трапу.`, { to: 'fd', v: 'lv' }),
      step('floor.screed', 'do', `Полусухая стяжка ${FND.xpsTop - FND.fin.stone} мм`, 'С фиброй, по маякам, над трубой — не меньше 45 мм; швы — в дверных проёмах по демпферной ленте и поперёк кухни-гостиной между петлями (там больше 6 м), подводки сквозь шов — в гофре.', { to: 'fd', v: 'lv' }),
      step('floor.cut', 'do', 'Нарезать швы под перегородками', `Через 2–3 суток — по разметке с плана, на треть толщины (диск с упором ${Math.round((FND.xpsTop - FND.fin.stone) / 3)} мм), в ${GKL.cut} мм от оси перегородки — под обшивкой, мимо дюбелей; ${F1(G.T.len)} м. Трубы лежат ниже реза. Потом — эластичный герметик.`, { to: 'fd', v: 'lv' }),
      step('floor.cure', 'do', 'Стяжка набирает прочность 28 суток', 'Первую неделю — под плёнкой, не сушить и не греть; ходить — через 3 суток. Пока она сохнет — потолки и стены; полы — после прогрева и замера влажности.')
    ] });
  S.push({ id: 'gkl', name: 'Перегородки ГКЛ', short: 'Перегородки', what: `${G.parts.length} перегородок, ${F1(G.T.area)} м² — по готовой стяжке, в сухом доме`, season: 'inside', wd: Math.ceil(G.T.area / 9) + 2, after: ['floor'], minAfter: [['floor', 28]],
    links: [{ to: 'ms', v: 'gkl', t: 'Перегородки: план и узлы' }, { to: 'ms', v: 'el', t: 'Развёртки каркаса' }, { to: 'est', v: 'finish', t: 'Смета' }],
    steps: [
      step('gkl.when', 'chk', 'Когда можно', 'Стяжке — не меньше 28 суток; мокрые работы закончены, в доме +10 °C и выше, влажность воздуха не выше 70 %. Ускорить — прогревом тёплым полом по листу «Тёплый пол».', { to: 'floor', v: 'collector' }),
      step('gkl.mark', 'do', 'Разметка и трубы', `Оси и проёмы — по плану перегородок, от стен. Трубы в стяжке — по фото трасс или тепловизором при включённом тёплом поле: труб под перегородками — ${G.T.cross}, у каждой — зона без дюбелей ±${GKL.keep} мм, они на развёртках.`, { to: 'ms', v: 'gkl' }),
      step('gkl.frame', 'do', 'Каркас', `ПН 75 на уплотнительной ленте: к стяжке — дюбель-гвоздями 6 × 40 (${G.T.dowelsF} шт., через ≤ 1000 мм, отверстие не глубже ${GKL.drill} мм), к балкам — саморезами через пароизоляцию. Стойки ПС 75 через ${GKL.step} мм, на ${GKL.slide} мм короче — к верхнему ПН не крепить: перекрытие прогибается. У дверей — UA 75 во всю высоту, перемычка из ПН.`, { to: 'ms', v: 'gel' }),
      step('gkl.emb', 'emb', 'Закладные, кабели, трубы', `Фанера 18 мм между стойками — под шкафы кухни, раковины, коллекторы, сушитель и стекло душа, ${F1(G.T.boardA)} м²; кабели — в гофре по каркасу к ${G.T.boxes} точкам, коробки для полых стен; подводки воды — до обшивки.`, { to: 'ms', v: 'gel' }),
      step('gkl.side1', 'do', 'Обшивка с одной стороны и вата', 'Два слоя 12,5 мм, швы второго слоя — со сдвигом на 600; со стороны санузлов и котельной — ГКЛВ. Вата 50 мм — плотно между стойками.'),
      step('gkl.chk', 'chk', 'Приёмка до второй стороны', 'Фото каждой перегородки с рулеткой: стойки, закладные, кабели и трубы — потом их не найти.'),
      step('gkl.side2', 'do', 'Вторая сторона и швы', 'Два слоя; швы первого слоя заполнить, второго — с армирующей лентой. Низ листа — на 10 мм выше стяжки, зазор — герметиком; в санузлах — лента гидроизоляции в угол.')
    ] });
  S.push({ id: 'finish', name: 'Потолки и стены', short: 'Стены', what: 'шпаклёвка и покраска стен, натяжные потолки — пока сохнет стяжка', season: 'inside', wd: 12, after: ['gkl'],
    links: [{ to: 'est', v: 'finish', t: 'Смета отделки' }],
    steps: [
      step('fin.paint', 'do', 'Шпаклёвка и покраска стен', 'Когда штукатурка высохла. В кухне-гостиной сначала короба на прогонах (ГКЛ по профилю) — их красят вместе со стенами; в холле — короб рекуператора. Красить до самого верха: полотно потолка встанет на 60 мм ниже балок.'),
      step('fin.ceil', 'do', 'Натяжные потолки', 'Во всех помещениях, после покраски стен: полотно ставят последним из мокрых и пыльных работ, в санузлах — после плитки на стенах. До полотна — закладные под светильники, диффузоры, клапаны и датчики (к обрешётке под балками), кабели выведены. Профиль — в блок дюбелями, в перегородки ГКЛ — саморезами через 100–150 мм в оба листа. В комнатах — по горизонту на 60 мм ниже балок, в кухне-гостиной — натяжной потолок по скатам свода, между коробами прогонов.')
    ] });
  // полы — по готовности стяжки: 28 суток набора прочности, прогрев тёплым полом и замер влажности; до этого — потолки и стены
  S.push({ id: 'floors', name: 'Полы, санузлы и чистовые сети', short: 'Полы', what: 'когда стяжка высохла: гидроизоляция и плитка санузлов, полы, двери, сантехника, свет, пусконаладка', season: 'inside', wd: 26, after: ['finish'], minAfter: [['floor', 40]],
    links: [{ to: 'fd', v: 'lv', t: 'Уровни пола' }],
    steps: [
      step('floors.heat', 'do', 'Прогрев стяжки тёплым полом', 'Не раньше 28-х суток после заливки: подача 25 °C — 3 дня, потом по 2–3 °C в день до расчётной, 4 дня держать и так же снизить. Проветривать, без сквозняков.', { to: 'floor', v: 'collector' }),
      step('floor.hum', 'chk', 'Влажность стяжки перед покрытием', 'Карбидным методом (CM) в нескольких точках каждой комнаты, после прогрева: под ламинат на тёплом полу — до 1,8 %, под плитку и обмазочную гидроизоляцию — до 2 %. Если выше — сушить дальше: этап сдвигается.'),
      step('fin.wpbath', 'do', 'Гидроизоляция санузлов', 'Обмазочная по полу и на 300 мм на стены, в душе — до 2 м; ленты в углах и вокруг труб.'),
      step('fin.tile', 'do', 'Плитка', 'Стены санузлов и фартук кухни, пол санузлов — по раскладке из раздела «Санузлы и кухня»; керамогранит остальных помещений — следующим шагом.'),
      step('fin.floor', 'do', 'Полы', 'Керамогранит и ламинат — когда стяжка высохла; под ламинат — подложка для тёплого пола; потом плинтус.'),
      step('fin.doors', 'do', 'Межкомнатные двери и подоконники', 'После полов — по чистовой отметке.'),
      step('fin.fix', 'do', 'Сантехника, розетки, свет', 'Унитазы, раковины, ванна и душ; розетки, выключатели, светильники, термостаты.'),
      step('fin.stove', 'do', 'Печь и дымоход', `Печь — на чистый пол; сэндвич ${STOVE.flue}/${STOVE.flueOut} строго вертикально через разделку в своде${stPlan(L, cover).over > STP.brace ? ', над кровлей — растяжки' : ''}; первый протоп — небольшим огнём.`, { to: 'st', v: 'list' }),
      step('fin.start', 'do', 'Пусконаладка', 'Котёл и тёплый пол: балансировка расходомеров по комнатам; вентиляция — тяга во всех вытяжках.', { to: 'floor', v: 'collector' }),
      step('fin.chk', 'chk', 'Замеры электрики', 'Электролаборатория: изоляция, цепь PE, срабатывание каждого УЗО и дифавтомата — с актом; потом все приборы под нагрузкой.', { to: 'el', v: 'sch' })
    ] });
  S.push({ id: 'out', name: 'Снаружи', short: 'Снаружи', what: 'цоколь, отмостка, ливнёвка, заземление, крыльцо, станция биоочистки', season: 'warm', wd: fd.drain ? 30 : 20, after: ['roof'],
    links: [{ to: 'fd', v: 'site', t: 'Отмостка и ливнёвка' }, { to: 'fd', v: 'n3', t: 'Крыльцо' }, { to: 'view', v: 'site', t: 'Участок' }],
    steps: [
      step('out.dig', 'do', 'Откопать по периметру', `Под отмостку на ~${Math.round(z.ground - z.blindBot)} мм; мастика на ФБС и пояс в два слоя.`, { to: 'fd', v: 'n1' }),
      ...(fd.drain ? [step('out.drain', 'do', 'Дренаж', 'Траншея до подошвы ФБС, мастика и мембрана на всю высоту, труба в щебне и геотекстиле, колодцы, насос.', { to: 'fd', v: 'site' })] : []),
      step('out.plinth', 'do', 'Цоколь', 'ЭППС 50 до верха пояса на клей без растворителей, сетка, штукатурка, отлив.'),
      step('out.storm', 'do', 'Ливнёвка', `Дождеприёмники под водостоками, ${F1(fd.storm.len / 1000)} м трубы с уклоном 1 % к колодцу и выпуску.`, { to: 'fd', v: 'site' }),
      step('out.earth', 'do', 'Заземление', `${fd.earth.n} электрода в 1,5 м от стены, полоса в котельную; по расчёту ~${Math.round(fd.earth.R)} Ом, допустимо до 30.`),
      step('out.blind', 'do', 'Отмостка', `${F1(fd.blind.area)} м²: геотекстиль, песок 150, ЭППС 50, сетка, бетон 100; швы через 2 м, уклон 2 % от стены.`, { to: 'fd', v: 'site' }),
      step('out.porch', 'do', 'Крыльцо и козырёк', 'Отдельно от дома, зазор 20 мм; ЭППС под всем крыльцом.', { to: 'fd', v: 'n3' }),
      step('out.sewer', 'do', 'Станция биоочистки', `Котлован ${F1(BP.pit / 1000)} × ${F1(BP.pit / 1000)} м на ${F1((BP.h + SITE.st.base) / 1000)} м с водоотливом, подушка песка 200 мм по уровню. Обсыпка ЦПС 1 : 5 слоями по 30 см, одновременно наливать воду в корпус — так его не выдавит. Вход Ø110 с уклоном 2 %, сброс ПНД 32 в канаву, кабель 3×1,5 в ПНД. Пуск — по инструкции производителя.`, { to: 'view', v: 'site' }),
      step('out.chk', 'chk', 'Приёмка снаружи', 'Пролить отмостку и ливнёвку: вода нигде не стоит и уходит в колодец; замер заземления.')
    ] });
  S.push({ id: 'facade', name: 'Фасад', short: 'Фасад', what: 'штукатурка по пеноблоку — когда стены отдали влагу', season: 'facade', wd: 12, after: ['plaster', 'floor'], minAfter: [['walls', 300]],
    links: [],
    steps: [
      step('fac.dry', 'chk', 'Стены просохли', 'Пеноблок отдаёт строительную влагу весь первый год. Плотный фасад сразу её запирает — штукатурку отслаивает.'),
      step('fac.base', 'do', 'Базовый слой с сеткой', 'Грунт, базовый клей 4–5 мм с сеткой 160 г/м², усиление углов проёмов.'),
      step('fac.dec', 'do', 'Декоративная штукатурка', 'Паропроницаемая — минеральная, силикатная или силиконовая; при +5 °C и выше, без дождя двое суток.')
    ] });
  S.push({ id: 'docs', name: 'Документы и заселение', short: 'Документы', what: 'технический план, регистрация, архив стройки', season: 'any', wd: 10, after: ['floors', 'out'],
    links: [],
    steps: [
      step('docs.plan', 'doc', 'Технический план', 'Кадастровый инженер замеряет дом и готовит техплан — в смету не входит.'),
      step('docs.notice', 'doc', 'Уведомление об окончании строительства', 'Через Госуслуги вместе с техпланом; администрация сама передаёт документы на кадастровый учёт и регистрацию права.'),
      step('docs.archive', 'doc', 'Архив стройки', 'Фото трасс, акты скрытых работ, паспорта котла и окон, схема щита — в одну папку.'),
      step('docs.chk', 'chk', 'Финальная проверка', 'Заземление, УЗО, протечки, тяга вентиляции и дымохода.')
    ] });
  return S;
}

// рабочий день: пн–пт, без новогодних каникул и майских праздников
function planWorkDay(t) {
  const d = new Date(t), wd = d.getUTCDay(), m = d.getUTCMonth(), day = d.getUTCDate();
  if (wd === 0 || wd === 6) return false;
  if (m === 0 && day <= 8) return false;
  if (m === 4 && (day === 1 || day === 9)) return false;
  return true;
}
const planSeasonOk = (season, t) => KGD_T[new Date(t).getUTCMonth()] >= PLAN_SEASON[season].t;
// календарь: этапы по порядку. Погодный этап целиком помещается в своё окно: если до холодов не успеть —
// он переносится на начало следующего сезона, а не обрывается на середине
function planSchedule(stages, start) {
  const p = String(start).split('-').map(Number), t0 = Date.UTC(p[0], p[1] - 1, p[2] || 1);
  const out = {};
  for (const s of stages) {
    let d = t0;
    for (const a of s.after) if (out[a]) d = Math.max(d, out[a].end + (out[a].wait || 0) * PLAN_DAY);
    for (const [a, days] of s.minAfter || []) if (out[a]) d = Math.max(d, out[a].end + days * PLAN_DAY);
    const ready = d;
    let first = null, cur = d, left = s.wd, guard = 0;
    while (left > 0 && guard++ < 6000) {
      if (!planSeasonOk(s.season, cur)) {
        // окно кончилось раньше этапа — начинаем заново с первого тёплого дня
        first = null; left = s.wd;
        while (!planSeasonOk(s.season, cur) && guard++ < 6000) cur += PLAN_DAY;
        continue;
      }
      if (planWorkDay(cur)) { if (first == null) first = cur; left--; }
      cur += PLAN_DAY;
    }
    out[s.id] = { start: first == null ? d : first, end: cur, wait: s.waitAfter || 0, ready, moved: first != null && first - ready > 20 * PLAN_DAY };
  }
  out.t0 = t0;
  out.t1 = Math.max(...stages.map(s => out[s.id].end));
  return out;
}
// деньги этапов — строки сметы по этапам плана; запас сметы распределяется пропорционально
const PLAN_COST = {
  prep: [['misc', ['consum', 'waste']]],
  zero: [['zero', null], ['misc', ['mixerTrip', 'plateRent']]],
  walls: [['walls', null], ['misc', ['delivery', 'scaffold']]],
  roof: [['roof', null]],
  open: [['open', null, ['doorIn', 'wDoor']]],
  mep: [['mep', null]],
  plaster: [['finish', ['plasterM2', 'wPlaster']]],
  floor: [['warm', null]],
  gkl: [['finish', null, null, ['Перегородки ГКЛ']]],
  finish: [['finish', ['paintSet', 'wPaint']], ['finish', null, null, ['Потолки']]],
  floors: [['finish', null, ['plasterM2', 'wPlaster', 'paintSet', 'wPaint'], ['Стены', 'Полы', 'Сантехника', 'Электрика чистовая']], ['open', ['doorIn', 'wDoor']]],
  out: [['out', null]],
  facade: [['finish', ['facadeSys', 'wFacade']]],
  docs: []
};
function planCosts(rows, crew, reserve = 0.07) {
  const out = {};
  for (const [id, sel] of Object.entries(PLAN_COST)) {
    const c = { mat: 0, work: 0, crew: false, workAll: 0 };
    for (const r of rows) {
      const hit = sel.some(([st, inc, exc, grps]) => r.st === st && (!inc || inc.includes(r.key)) && (!exc || !exc.includes(r.key)) && (!grps || grps.includes(r.grp)));
      if (!hit) continue;
      if (r.work) { c.workAll += r.sum || 0; if (crew[r.st]) { c.work += r.sum || 0; c.crew = true; } } else c.mat += r.sum || 0;
    }
    c.total = (c.mat + c.work) * (1 + reserve);
    out[id] = c;
  }
  return out;
}
// деньги по месяцам: материалы — к началу этапа, работа — по мере выполнения
function planCash(stages, sched, costs, reserve = 0.07) {
  const ym = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const m0 = ym(sched.t0), m1 = ym(sched.t1 - 1), rows = [];
  for (let k = m0; k <= m1; k++) rows.push({ k, y: Math.floor(k / 12), m: k % 12, mat: 0, work: 0 });
  const at = k => rows[k - m0];
  for (const s of stages) {
    const c = costs[s.id], sc = sched[s.id];
    if (!c || !sc) continue;
    // этап с паузой на зиму — материалы к продолжению, а не к первым отметкам
    if (c.mat) at(ym(sc.segs ? sc.segs[sc.segs.length - 1][0] : sc.start)).mat += c.mat * (1 + reserve);
    if (c.work) {
      const days = [];
      for (const [a, b] of sc.segs || [[sc.start, sc.end]]) for (let t = a; t < b; t += PLAN_DAY) if (planWorkDay(t)) days.push(t);
      for (const t of days) at(ym(t)).work += c.work * (1 + reserve) / days.length;
    }
  }
  let cum = 0;
  for (const r of rows) { r.total = r.mat + r.work; cum += r.total; r.cum = cum; }
  return rows;
}
// что заказать заранее — с датой «не позже»
function planLead(sched) {
  const s = id => sched[id];
  const L = [];
  if (s('walls')) L.push({ id: 'blocks', t: 'Пеноблок', by: s('walls').start - 28 * PLAN_DAY, n: 'выдержка 28 суток до кладки' });
  if (s('walls')) L.push({ id: 'masons', t: 'Бригада на кладку', by: s('walls').start - 30 * PLAN_DAY, n: 'за месяц до начала' });
  if (s('roof')) L.push({ id: 'roofers', t: 'Кровельщики и материалы кровли', by: s('roof').start - 21 * PLAN_DAY, n: 'пиломатериал — сушить под навесом' });
  if (s('walls')) L.push({ id: 'windows', t: 'Окна', by: s('walls').end, n: 'замер по проёмам, изготовление 2–3 недели' });
  if (s('mep')) L.push({ id: 'boiler', t: 'Котёл, коллектор, трубы и кабель', by: s('mep').start - 14 * PLAN_DAY, n: 'за две недели' });
  if (s('floor')) L.push({ id: 'screed', t: 'Бригада полусухой стяжки', by: s('floor').start - 14 * PLAN_DAY, n: 'обычно привозит песок и цемент сама' });
  if (s('out')) L.push({ id: 'septic', t: 'Станция биоочистки, экскаватор', by: s('out').start - 14 * PLAN_DAY, n: 'с доставкой и монтажом' });
  return L.sort((a, b) => a.by - b.by);
}
// ---- доставки (ред. 65): вся закупка — привозами примерно на две недели работ, по порядку стройки ----
// Каждый шаг плана берёт свои строки сметы (DLV_STEP: вес шага в днях этапа и выборки 'этап:ключ', 'этап:@группа', 'этап:@группа:ключ');
// строка сметы попадает в первый по плану шаг, который её выбирает. Привоз — шаги, которые начинаются в пределах DLV.days от первого.
// Внутри привоза одинаковые позиции (один ключ цены) складываются; трубы трасс — кусками и фасониной из sewerKit / stormKit / stationKit.
const DLV = { days: 14, truck: 10, mixer: 8, handMix: 0.5, early: 2 };
const DLV_STEP = [
  ['zero.joints', 1, ['zero:@Ленты ФБС']],
  ['zero.drill', 1, []],
  ['zero.sleeves', 0.5, ['zero:sleeve110']],
  ['zero.belt', 4, ['zero:@Армопояс по ФБС']],
  ['zero.sewer', 2, ['zero:pvc110', 'zero:pvc50', 'zero:fit110', 'zero:fit50', 'zero:trapF']],
  ['zero.inlets', 1, ['zero:pnd32', 'zero:pnd63']],
  ['zero.sand', 3, ['zero:geo150', 'zero:sand']],
  ['zero.prep', 2, ['zero:@Пол по грунту']],
  ['walls.wp', 0.5, ['walls:wpRoll']],
  // блоки — сразу на всю коробку: первый ряд кладут из них же, завод привозит поддонами
  ['walls.row1', 2, ['walls:@Кладка']],
  ['walls.mas', 12, []],
  ['walls.lint', 1.5, ['walls:@Перемычки']],
  ['walls.top', 3, ['walls:@Верхний пояс']],
  ['walls.gables', 4, ['walls:@Фронтоны']],
  ['roof.ml', 3, ['roof:@Дерево', 'roof:@Метизы']],
  ['roof.raft', 5, []],
  ['roof.memb', 3, ['roof:windMemb', 'roof:sealTape', 'roof:drip', 'roof:eaveStrip', 'roof:gutterBr']],
  ['roof.pens', 1, ['roof:chimPass', 'roof:ventPass', 'roof:ventCap', 'roof:sparkCap', 'roof:meshSteel']],
  ['roof.cover', 3, ['roof:@Покрытие']],
  ['roof.eave', 2, ['roof:@Свесы']],
  ['roof.gut', 1.5, ['roof:@Водосток']],
  ['roof.safe', 1, ['roof:@Молниезащита', 'roof:@Безопасность']],
  ['roof.attic', 0.5, ['roof:atticDoor', 'roof:grilleGable']],
  ['open.win', 2, ['open:window']],
  ['open.sills', 1, ['open:sillSet']],
  ['open.door', 1, ['open:doorEntry']],
  ['mep.elec', 5, ['mep:@Электрика']],
  ['mep.panel', 2, ['mep:@Щит']],
  ['mep.lv', 2, ['mep:utp', 'mep:leakCab', 'mep:lvCab']],
  ['mep.water', 2, ['mep:pex20w', 'mep:pex25w', 'mep:pexFit', 'mep:waterOut', 'mep:cleanout', 'mep:valveBall', 'mep:filterSet', 'mep:dielU', 'mep:relief32', 'mep:pvc110']],
  ['mep.boiler', 2, ['mep:boiler6', 'mep:boilerKit', 'mep:safeTherm', 'mep:bypassV', 'mep:fillSet', 'mep:pex20h', 'mep:dhw', 'mep:dhwSafe']],
  ['mep.vent', 2, ['mep:mvhr', 'mep:mvhrBox', 'mep:mvhrDrain', 'mep:mvhrCab', 'mep:mvhrCtl', 'mep:silencer', 'mep:gableGrille', 'mep:ductIns', 'mep:hoodDuct', 'mep:blockPipe', 'mep:stoveAir']],
  ['plaster.prime', 1, ['finish:primerDeep', 'finish:beacons', 'finish:meshJoint']],
  ['plaster.walls', 7, ['finish:plasterM2']],
  ['floor.ceil', 3, ['warm:@Утепление']],
  ['floor.wp', 1, ['warm:primerW', 'warm:wpSA']],
  ['floor.xps', 2, ['warm:xps50', 'warm:film', 'warm:damper']],
  ['floor.ufh', 3, ['warm:@Тёплый пол', 'mep:manifold', 'mep:manBox', 'mep:servo']],
  ['floor.screed', 3, ['warm:@Пол']],
  ['gkl.frame', 4, ['finish:gklStud', 'finish:gklGuide', 'finish:gklUA', 'finish:gklDowel', 'finish:gklDowelGB']],
  ['gkl.side1', 3, ['finish:gklSheet', 'finish:gklSheetW', 'finish:gklScrewW', 'finish:plywood18', 'finish:@Перегородки ГКЛ:lumber']],
  ['gkl.side2', 3, ['finish:@Перегородки ГКЛ']],
  ['fin.ceil', 8, ['finish:purBox', 'finish:stretch', 'finish:stretchR', 'finish:stretchEmb']],
  ['fin.paint', 8, ['finish:paintSet']],
  ['fin.wpbath', 2, ['finish:wpCoat']],
  ['fin.tile', 8, ['finish:tileWall', 'finish:tileFloor', 'finish:porcelain', 'mep:hatch']],
  ['fin.floor', 4, ['finish:laminate', 'finish:skirting']],
  ['fin.doors', 3, ['open:doorIn']],
  ['fin.fix', 5, ['finish:@Сантехника', 'finish:@Электрика чистовая', 'mep:@Слаботочка и умный дом', 'mep:@Отопление:thermo', 'mep:ufhCtrl', 'mep:conv500', 'mep:conv750', 'mep:conv1000', 'mep:conv1500', 'mep:conv2000', 'mep:towelE', 'mep:ac', 'mep:@Вентиляция']],
  ['fin.stove', 2, ['mep:stove', 'mep:chimSand', 'mep:chimKit']],
  ['out.dig', 3, ['out:@Цоколь:primerW', 'out:@Цоколь:mastic']],
  ['out.drain', 5, ['out:@Дренаж']],
  ['out.plinth', 4, ['out:@Цоколь']],
  ['out.storm', 4, ['out:@Ливнёвка']],
  ['out.earth', 1, ['out:@Заземление']],
  ['out.blind', 6, ['out:@Отмостка']],
  ['out.porch', 4, ['out:@Крыльцо']],
  ['out.sewer', 3, ['out:@Станция биоочистки']],
  ['fac.base', 6, ['finish:facadeSys']]
];
// как это возят: сыпучее — самосвалом, бетон — миксером к заливке, блоки и ЖБИ — манипулятором, длинное — длинномером
const DLV_CAT = [
  ['bulk', 'Сыпучее — самосвалом', /^(sand|sandScr|gravel|pgs)$/],
  ['conc', 'Бетон — миксером к дню заливки', /^(concB20|concB15|concOut|concPad)$/],
  ['heavy', 'Блоки и ЖБИ — манипулятором', /^(block400|block250|lint_)/],
  ['order', 'Под заказ — привозит поставщик', /^(window|sillSet|doorEntry|bioSt|stretch|ac|mvhr)$/],
  ['pipe', 'Трубы и фасонина', /^(pvc110|pvc50|fit110|fit50|pvc110o|elbow110o|tee110o|drainPipe|pnd32|pnd63|sleeve110|pex20w|pex25w|pex20h|pex16|pexFit|eurocone|trapF|relief32|cleanout|inlet|stormWell|drainWell|chimSand)$/],
  ['metal', 'Арматура и металл', /^(reb\d+|wire|mesh100|earthRod|earthStrip|dnWire|studM12|studM16)$/],
  ['roofel', 'Кровля и водосток: доборные элементы', /^(profRidge|eaveStrip|edgeStrip|drip|gutter|funnel|downpipe|gutterBr|elbowSet|snowGuard|leafGuard|ventMesh|eaveSeal|plinthFlash|chimPass|ventPass|ventCap|sparkCap|purCap)$/],
  ['elec', 'Кабель и электрика', /^(cab|kup|box|boxHollow|jbox|lbox|panelBox|qsIn|spd|peTerm|vRelay|prioRelay|genSwitch|genInlet|photoRelay|rcbo|brk|rcd|crossMod|combBus|panelWire|utp|steelP|leakCab|pugv|sock|switchD|outletT|lamp)/],
  ['wood', 'Дерево и листы', /^(lumber|lumberDry|formBoard|plywood|plywood18|gkl|profSheet|soffit|purBox)/],
  ['ins', 'Утеплитель, плёнки, гидроизоляция', /^(xps|minwool|vapor|windMemb|film|geo|wpRoll|wpSA|memb|purWp|damper|gklWool|mastic|primerW|wpCoat)/],
  ['dry', 'Смеси и химия в мешках', /^(mortar40|cement|chaseGlue|foamGlue|xpsGlue|plasterM2|primerDeep|paintSet|gklFug|antiseptic|woodPaint|fiber|cutJoint|meshGlue|plinthFin|facadeSys|tileWall|tileFloor|porcelain|laminate)$/],
  ['fix', 'Крепёж и мелочь', /^(nails|screw|roofScrew|raftBr|hanger|dowel|gklTn|gklDowel|gklScrewW|wallTie|gklTape|gklArm|sealTape|vaporTape|purTape|purPsul|beacons|meshJoint|joint|clips|dnHolder|dnClamp)/],
  ['other', 'Оборудование, приборы и остальное', /.*/]
];
// упаковка и штуки: чтобы в магазине сразу назвать, сколько брать
// что заказывать заранее: за сколько дней до привоза и почему
const DLV_LEAD = {
  block400: [30, 'выдержка блока 28 суток на складе завода'], block250: [30, 'вместе с блоком наружных стен'],
  lumber: [21, 'подсушить под навесом'], lumberDry: [21, 'камерной сушки — под заказ'],
  window: [21, 'замер по готовым проёмам, изготовление 2–3 недели'], doorEntry: [14, 'под размер проёма'],
  bioSt: [14, 'с доставкой и монтажом, экскаватор'], boiler6: [14, 'котёл, коллектор и трубы — за две недели'],
  mvhr: [21, 'под заказ'], stretch: [14, 'замер после штукатурки, привозит монтажник'], stove: [14, ''], ac: [14, 'с монтажом']
};
const REB_KG = { 6: 0.222, 8: 0.395, 10: 0.617, 12: 0.888 };
function dlvPack(key, qty, name) {
  const n = Math.ceil(qty - 1e-9);
  let m;
  if ((m = /^reb(\d+)$/.exec(key))) { const kgm = REB_KG[+m[1]]; if (kgm && qty / kgm < 6) return `≈ ${fmtN1(qty / kgm)} м — отрезом`; if (kgm) { const bars = Math.ceil(qty / kgm / 11.7); return `≈ ${bars} ${plural(bars, 'пруток', 'прутка', 'прутков')} по 11,7 м${+m[1] === 6 ? ' (или бухтой)' : ''} — длинномер, или попросите порезать пополам`; } }
  if (key === 'block400' || key === 'block250') {
    const t = key === 'block400' ? WALL_T : 250, one = 0.6 * 0.3 * t / 1000, pcs = Math.ceil(qty / one - 1e-6), pal = Math.ceil(qty / 1.8 - 1e-6);
    return `${pcs} блоков, ~${pal} ${plural(pal, 'поддон', 'поддона', 'поддонов')} по 1,8 м³`;
  }
  if (/^cab(15|25|525|34|54)$/.test(key)) { const b = Math.ceil(qty / 100 - 1e-9); return `${b} ${plural(b, 'бухта', 'бухты', 'бухт')} по 100 м`; }
  if (key === 'steelP') { const p = Math.ceil(qty / 3 - 1e-9); return `${p} шт по 3 м`; }
  if (key === 'pex16') return qty <= 600 ? 'одной бухтой 600 м — петли целые, без соединений в стяжке' : `${Math.ceil(qty / 600)} бухты по 600 м — петли целые`;
  if (key === 'pex20w' || key === 'pex25w') { const b = Math.ceil(qty / 50 - 1e-9); return `${b} ${plural(b, 'бухта', 'бухты', 'бухт')} по 50 м в гофре`; }
  if (key === 'utp') { const b = Math.ceil(qty / 305 - 1e-9); return `${b} ${plural(b, 'коробка', 'коробки', 'коробок')} по 305 м`; }
  if (key === 'drainPipe') { const b = Math.ceil(qty / 50 - 1e-9); return `${b} ${plural(b, 'бухта', 'бухты', 'бухт')} по 50 м`; }
  if (key === 'pnd32' || key === 'pnd63') return 'отрезом с бухты';
  if (key === 'pvc110' && /стояк|для канализации/i.test(name || '')) { const p = Math.ceil(qty / 2 - 1e-9); return `серая ПП, ${p} шт по 2 м`; }
  if (key === 'gutter') { const p = Math.ceil(qty / 3 - 1e-9); return `${p} шт по 3 м`; }
  if (key === 'downpipe') { const p = Math.ceil(qty / 3 - 1e-9); return `${p} шт по 3 м`; }
  if (key === 'xps50' || key === 'xps60') { const pk = Math.ceil(qty / (key === 'xps50' ? 4.86 : 4.16) - 1e-9); return `~${pk} ${plural(pk, 'пачка', 'пачки', 'пачек')} (1185 × 585)`; }
  void n;
  return '';
}
function deliveryPlan(stages, sched, rows, kits = {}) {
  const DAYMS = 864e5;
  const sel = DLV_STEP.map(([id, w, s]) => ({ id, w, s: s.map(x => { const [st, k, k2] = x.split(':'); return k[0] === '@' ? { st, grp: k.slice(1), key: k2 || null } : { st, key: k }; }) }));
  const hit = (r, q) => r.st === q.st && (q.grp ? r.grp === q.grp && (!q.key || r.key === q.key) : r.key === q.key);
  // шаги: время по календарю этапа, вес — из DLV_STEP (шаги-проверки и покупки — без своего времени)
  const stepT = {}, stepS = {};
  for (const s of stages) {
    const sc = sched[s.id]; if (!sc || sc.start == null) continue;
    const ws = s.steps.map(q => { const d = sel.find(x => x.id === q.id); return d ? d.w : (q.k === 'do' ? 1 : 0); });
    const W = sum(ws) || 1;
    let acc = 0;
    s.steps.forEach((q, i) => { const a = sc.start + (sc.end - sc.start) * acc / W; acc += ws[i]; stepT[q.id] = [a, sc.start + (sc.end - sc.start) * acc / W]; stepS[q.id] = { st: s, q }; });
  }
  const mat = rows.filter(r => !r.work && r.st !== 'misc' && +r.qty > 0);
  const own = new Map(), left = [];
  for (const r of mat) {
    const d = sel.find(x => stepT[x.id] && x.s.some(q => hit(r, q)));
    if (d) own.set(r, d.id); else left.push(r);
  }
  // шаги со строками — по времени начала (при равенстве — по порядку этапов и шагов)
  const order = [];
  stages.forEach((s, i) => s.steps.forEach((q, j) => { if (stepT[q.id]) order.push({ id: q.id, t: stepT[q.id][0], e: stepT[q.id][1], o: i * 100 + j }); }));
  const used = new Set(own.values());
  const live = order.filter(x => used.has(x.id)).sort((a, b) => a.t - b.t || a.o - b.o);
  const out = [];
  for (const x of live) {
    const cur = out[out.length - 1];
    if (cur && x.t < cur.t0 + DLV.days * DAYMS) { cur.ids.push(x.id); cur.t1 = Math.max(cur.t1, x.e); }
    else out.push({ ids: [x.id], t0: x.t, t1: x.e });
  }
  const catOf = k => DLV_CAT.find(c => c[2].test(k));
  return out.map((d, i) => {
    const rs = mat.filter(r => d.ids.includes(own.get(r)));
    const kitHit = r => Object.values(kits).find(k => k && k.st === r.st && k.grp === r.grp && k.keys.includes(r.key));
    const items = new Map(), sumAll = sum(rs.map(r => r.sum || 0));
    const useOf = r => { const s = stepS[own.get(r)]; return s ? s.q.t : ''; };
    const put = (key, name, qty, unit, cat, use, note, kit) => {
      const k = cat + '|' + (kit ? 'kit:' + name : key + '|' + unit);
      const it = items.get(k) || { key, name, qty: 0, unit, cat, use: new Set(), notes: new Set(), kit: !!kit };
      if (it.name !== name && !kit) it.name = (ESTP[key] && ESTP[key].name) || it.name;
      it.qty += qty; if (use) it.use.add(use); if (note) it.notes.add(note);
      items.set(k, it);
    };
    const kitsIn = new Set();
    for (const r of rs) {
      const kt = kitHit(r);
      if (kt) { kitsIn.add(kt); continue; }
      put(r.key, r.name, +r.qty, r.unit, catOf(r.key)[0], useOf(r), '', false);
    }
    for (const kt of kitsIn) {
      const r0 = rs.find(r => kitHit(r) === kt);
      for (const it of kt.kit.items) put('kit', it.name.replace(/ — (рыжий, наружный|серый)$/, ' ($1)').replace(/ \((рыжий, наружный)\)$/, ' (рыжий)'), it.qty, it.unit, 'pipe', kt.kit.title, it.note || '', true);
      void r0;
    }
    // упаковка, длина и мелкие объёмы бетона
    const list = [...items.values()].map(it => {
      const pack = it.kit ? '' : dlvPack(it.key, it.qty, it.name);
      return { key: it.key, name: it.name, qty: Math.round(it.qty * 100) / 100, unit: it.unit, cat: it.cat, use: [...it.use], note: [pack, ...it.notes].filter(Boolean).join('; '), kit: it.kit };
    });
    // бетон — по заливкам (шаг — одна заливка), рейсы миксера; совсем мало — замес на месте
    const pours = [];
    for (const id of d.ids) {
      const v = sum(rs.filter(r => own.get(r) === id && catOf(r.key)[0] === 'conc').map(r => +r.qty));
      if (v > 0) pours.push({ id, t: stepS[id].q.t, v: Math.round(v * 100) / 100, trips: v < DLV.handMix ? 0 : Math.ceil(v / DLV.mixer - 1e-9) });
    }
    for (const x of list) if (x.cat === 'conc' && x.qty < DLV.handMix) { const bags = Math.ceil(x.qty * 2100 / 40); x.note = [`мало для миксера — замешать на месте: ~${bags} ${plural(bags, 'мешок', 'мешка', 'мешков')} пескобетона М300 по 40 кг`, x.note].filter(Boolean).join('; '); }
    const bulk = list.filter(x => x.cat === 'bulk').map(x => ({ name: x.name, v: x.qty, trips: Math.ceil(x.qty / DLV.truck - 1e-9) }));
    const has = c => list.some(x => x.cat === c);
    const long = list.some(x => /^(reb\d+|lumber|lumberDry|formBoard|profSheet)$/.test(x.key));
    const cats = DLV_CAT.map(c => ({ id: c[0], t: c[1], items: list.filter(x => x.cat === c[0]) })).filter(c => c.items.length);
    for (const c of cats) c.items.sort((a, b) => (a.kit === b.kit ? 0 : a.kit ? -1 : 1));
    const stIds = [...new Set(d.ids.map(id => stepS[id].st.id))];
    return {
      n: i + 1, ids: d.ids, t0: d.t0, t1: d.t1, by: d.t0 - DLV.early * DAYMS,
      steps: d.ids.map(id => ({ id, t: stepS[id].q.t, st: stepS[id].st.id })), stages: stIds.map(id => stages.find(s => s.id === id).short),
      lead: [...new Set(rs.map(r => r.key))].filter(k => DLV_LEAD[k]).map(k => ({ key: k, name: (list.find(x => x.key === k) || {}).name || ESTP[k].name, by: d.t0 - DLV.early * DAYMS - DLV_LEAD[k][0] * DAYMS, n: DLV_LEAD[k][1] })),
      cats, pours, bulk, crane: has('heavy'), long, shop: list.some(x => !['bulk', 'conc', 'heavy', 'order'].includes(x.cat)), sum: sumAll, nItems: list.length
    };
  }).concat(left.length ? [{ n: out.length + 1, ids: [], t0: null, t1: null, by: null, steps: [], stages: ['без шага плана'], cats: [{ id: 'other', t: 'Без шага плана', items: left.map(r => ({ key: r.key, name: r.name, qty: r.qty, unit: r.unit, cat: 'other', use: [], note: '' })) }], pours: [], bulk: [], crane: false, long: false, shop: true, sum: sum(left.map(r => r.sum || 0)), nItems: left.length, orphan: true }] : []);
}
// комплекты трасс для доставок: какие строки сметы ими заменяются
function dlvKits(L, fd) {
  return {
    sewer: { st: 'zero', grp: 'Сети под полом', keys: ['pvc110', 'pvc50', 'fit110', 'fit50'], kit: sewerKit(L) },
    storm: { st: 'out', grp: 'Ливнёвка', keys: ['pvc110o', 'elbow110o', 'tee110o'], kit: stormKit(fd) },
    station: { st: 'out', grp: 'Станция биоочистки', keys: ['pvc110o'], kit: stationKit(L) }
  };
}
// ==PLAN END==

// ==MS START==
/* ---------- Порядовка кладки ----------
   Блок 600 × 300 по фасаду, толщина — на всю стену, в один блок: наружная 400 (или 500), несущие 250; перегородки — ГКЛ.
   Первый ряд — на раствор 20 мм, дальше — клей-пена, шов ~2 мм. Углы — с перевязкой через ряд: в нечётных рядах насквозь идут
   северная и южная стены, в чётных — западная и восточная. Несущие стены примыкают к наружным встык, на стальных связях
   через ряд; друг с другом — с перевязкой. Перегородки — встык, на связях через ряд. Швы соседних рядов смещены не меньше
   чем на 120 мм (0,4 высоты блока). */
const MS = { L: 600, H: 300, J: 2, M1: 20, minP: 150, minOff: 120, kerf: 5, gap: 20, lintH: 140, snapSill: 80, strip: 50, purGap: 20 };
// наружная стена — в один блок на всю толщину; остальные — тоже в один
const msWythes = T => [T];
// перемычки 2ПБ по 120 в наружной стене: сколько входит в толщину с ЭППС не тоньше 40 снаружи (300 → 2 + 60, 400 → 3 + 40)
const lintN = T => Math.max(2, Math.floor((T - 40) / 120));
// ряды от основания до верха: последний — доборный, распиленный по высоте
function msRows(base, top) {
  const out = [];
  for (let k = 0; k < 40; k++) {
    const zb = base + MS.M1 + k * (MS.H + MS.J);
    if (zb >= top - 40) break;
    const zt = Math.min(zb + MS.H, top);
    out.push({ i: k + 1, zb, zt, h: zt - zb, cut: zt - zb < MS.H - 1 });
  }
  return out;
}
// раскладка одного участка ряда: динамикой по сетке 25 мм — блоки по 600, подрезка там, где иначе швы сойдутся
// со швами ряда ниже (ближе 120 мм) или с соседней верстой (ближе 100 мм)
function msLay(p0, p1, prevJ, otherJ) {
  const Ls = p1 - p0;
  if (Ls <= MS.L + 0.5) return [[p0, p1]];
  const step = 25, n = Math.floor(Ls / step + 1e-9);
  const xs = Array.from({ length: n + 1 }, (_, i) => p0 + i * step);
  if (p1 - xs[n] > 0.5) xs.push(p1);
  const N = xs.length, best = new Array(N).fill(Infinity), from = new Array(N).fill(-1);
  const near = (x, arr) => { let m = Infinity; for (const q of arr) { const d = Math.abs(q - x); if (d < m) m = d; } return m; };
  const jc = xs.map((x, i) => {
    if (i === N - 1) return 0;
    const dp = near(x, prevJ), dq = near(x, otherJ);
    return (dp < MS.minOff ? 100 + (MS.minOff - dp) : 0) + (dq < 100 ? 20 + (100 - dq) / 5 : 0);
  });
  best[0] = 0;
  for (let i = 0; i < N; i++) {
    if (best[i] === Infinity) continue;
    for (let k = i + 1; k < N; k++) {
      const l = xs[k] - xs[i];
      if (l > MS.L + 0.5) break;
      if (l < MS.minP - 0.5 && !(i === 0 && k === N - 1)) continue;
      // резаный блок дороже целого; у углов и откосов — ещё дороже: там лучше целый
      const cut = Math.abs(l - MS.L) > 0.5, edge = i === 0 || k === N - 1, nearEnd = Math.min(xs[i] - p0, p1 - xs[k]) < 1200;
      const c = best[i] + (cut ? 10 + (l < 300 ? 3 : 0) + (edge ? 4 : nearEnd ? 2 : 0) : 0) + jc[k];
      if (c < best[k]) { best[k] = c; from[k] = i; }
    }
  }
  if (best[N - 1] === Infinity) return [[p0, p1]];
  const out = [];
  for (let k = N - 1; k > 0; k = from[k]) out.unshift([xs[from[k]], xs[k]]);
  return out;
}
const msSub = (span, gaps) => {
  let segs = [span.slice()];
  for (const [g0, g1] of gaps) {
    const nx = [];
    for (const [a, b] of segs) {
      if (g1 <= a + 0.5 || g0 >= b - 0.5) { nx.push([a, b]); continue; }
      if (g0 > a + 0.5) nx.push([a, g0]);
      if (g1 < b - 0.5) nx.push([g1, b]);
    }
    segs = nx;
  }
  return segs.filter(([a, b]) => b - a > 0.5);
};
// блок фронтона, обрезанный по скату: прямоугольник ∩ выпуклый контур фронтона (Сазерленд — Ходжмен)
function msClip(rect, poly) {
  const ar = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), sg = ar > 0 ? 1 : -1;
  let out = rect;
  for (let i = 0; i < poly.length && out.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue;
    const side = p => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const src = out; out = [];
    for (let j = 0; j < src.length; j++) {
      const p = src[j], q = src[(j + 1) % src.length], sp = side(p), sq = side(q), ip = sp >= -1e-6, iq = sq >= -1e-6;
      if (ip) out.push(p);
      if (ip !== iq) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}
const msArea = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// перегородка по комнатам с двух сторон: «комната №2, комната №3 — холл»
const MS_ROOM = { kitchen: 'кухня', room1: 'комната №1', room2: 'комната №2', room3: 'комната №3', hall: 'холл', entry: 'прихожая', wardrobe: 'гардероб', bath1: 'ванная', bath2: 'душевая', boiler: 'котельная' };
function msPartName(L, w) {
  const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
  const side = sg => {
    const out = [];
    for (const f of [0.12, 0.5, 0.88]) {
      const p = w.dir === 'x' ? [w.x0 + (w.x1 - w.x0) * f, sg < 0 ? w.y0 - 200 : w.y1 + 200] : [sg < 0 ? w.x0 - 200 : w.x1 + 200, w.y0 + (w.y1 - w.y0) * f];
      const r = L.rooms.find(q => inPoly(p, q.poly) || (q.extra && inPoly(p, q.extra)));
      const n = r ? MS_ROOM[r.id] || r.name.toLowerCase() : null;
      if (n && !out.includes(n)) out.push(n);
    }
    return out.join(', ');
  };
  const a = side(-1), b = side(1);
  return a && b ? `${a} — ${b}` : a || b || w.id;
}
// стены порядовки: оси, версты, пролёт в нечётных и чётных рядах, разрывы под примыкания
function msRuns(L) {
  // tIn — на сколько несущая заходит в наружную стену; при кладке в один блок — встык, на связях
  const T = L.T, ws = msWythes(T), tIn = ws.length > 1 ? ws[ws.length - 1] : 0, W = L.W, H = L.H;
  const by = id => L.walls.find(w => w.id === id);
  const wyth = (c0, c1, outerAtStart) => {
    const res = []; let c = outerAtStart ? c0 : c1;
    ws.forEach((w, i) => { const a = outerAtStart ? c : c - w, b = outerAtStart ? c + w : c; res.push({ k: ws.length === 1 ? 's' : i === 0 ? 'o' : 'i', c0: a, c1: b, w }); c = outerAtStart ? b : a; });
    return res;
  };
  const XW = by('XW'), LW = by('LW');
  const runs = [
    { id: 'N', name: 'Северная', kind: 'outer', dir: 'x', wall: by('N'), wy: wyth(0, T, true), span: { 1: [0, W], 0: [T, W - T] }, view: 'с севера', flip: true },
    { id: 'S', name: 'Южная', kind: 'outer', dir: 'x', wall: by('S'), wy: wyth(H - T, H, false), span: { 1: [0, W], 0: [T, W - T] }, view: 'с юга', flip: false },
    { id: 'W', name: 'Западная', kind: 'outer', dir: 'y', wall: by('W'), wy: wyth(0, T, true), span: { 1: [T, H - T], 0: [0, H] }, view: 'с запада', flip: true },
    { id: 'E', name: 'Восточная', kind: 'outer', dir: 'y', wall: by('E'), wy: wyth(W - T, W, false), span: { 1: [T, H - T], 0: [0, H] }, view: 'с востока', flip: false },
    { id: 'XW', name: 'Несущая у кухни', kind: 'bear', dir: 'y', wall: XW, wy: [{ k: 's', c0: XW.x0, c1: XW.x1, w: XW.x1 - XW.x0 }], span: { 1: [T, H - T], 0: [T - tIn, H - T + tIn] }, view: 'из холла', flip: false },
    { id: 'LW', name: 'Несущая продольная', kind: 'bear', dir: 'x', wall: LW, wy: [{ k: 's', c0: LW.y0, c1: LW.y1, w: LW.y1 - LW.y0 }], span: { 1: [XW.x1, W - T], 0: [XW.x0, W - T + tIn] }, view: 'с юга', flip: false }
  ];
  // в чётных рядах продольная несущая проходит сквозь стену у кухни: там разрыв
  const gaps = { 'XW:s:0': [[LW.y0, LW.y1]] };
  if (tIn) Object.assign(gaps, { 'N:i:0': [[XW.x0, XW.x1]], 'S:i:0': [[XW.x0, XW.x1]], 'E:i:0': [[LW.y0, LW.y1]] });
  return { runs, gaps, ws, tIn };
}
function msPlan(L, fd) {
  const T = L.T, rf = L.sys.roof, e = L.sys.est, z = fd.z;
  const base = z.beltTop, top = rf.z.masonry;
  const rowsW = msRows(base, top);
  const { runs, gaps, ws, tIn } = msRuns(L);
  const lintOf = id => e.lintels.find(l => l.id === id) || { L: 0, n: 0, mark: '' };
  // проёмы — к рядам. Окна: перемычка кончается на шве ряда, низ — на шве, если до него не больше 80 мм (в модели окна
  // уже стоят так). Двери — высотой по проекту: перемычку поднимают до шва, если до него не больше 50 мм, иначе над ней
  // кладут подрезанные по высоте блоки
  const lines = rows => rows.map(r => r.zt);
  const nearest = (arr, v) => arr.reduce((m, q) => (Math.abs(q - v) < Math.abs(m - v) ? q : m), arr[0]);
  const prepOps = (run, rows) => (run.wall.openings || []).map(o => {
    const rb = rows[0].zb - MS.M1;
    const tops = rows.filter(r => !r.cut).map(r => r.zt - MS.lintH);
    const up = tops.find(t => t >= o.top - 0.5 && t - o.top <= MS.strip);
    const zHi = o.kind === 'win' ? nearest(tops, o.top) : up ?? o.top, li = lintOf(o.id);
    let zLo = rb, dSill = 0;
    if (o.kind === 'win') { const s = nearest(lines(rows), o.sill); zLo = Math.abs(s - o.sill) <= MS.snapSill ? s : o.sill; dSill = zLo - o.sill; }
    const e2 = li.L ? Math.max(0, (li.L - (o.b - o.a)) / 2) : 150;
    return { id: o.id, kind: o.kind, a: o.a, b: o.b, zLo, zHi, e: e2, lint: li, sill: o.sill, top: o.top, dSill, dTop: zHi - o.top };
  });
  const out = { rowsW, runs: [], ws, T, base, top, warn: [], slivers: [], ties: [] };
  for (const run of runs) {
    const rows = rowsW;
    const ops = prepOps(run, rows);
    const R = { id: run.id, name: run.name, kind: run.kind, dir: run.dir, view: run.view, flip: run.flip, wy: run.wy, ops, rows: [], len: 0 };
    const prev = {};
    for (const r of rows) {
      const par = r.i % 2, row = { i: r.i, zb: r.zb, zt: r.zt, h: r.h, cut: r.cut, wy: {} };
      const lints = [];
      for (const w of run.wy) {
        const span = run.span[par];
        const gp = (gaps[`${run.id}:${w.k}:${par}`] || []).slice(), notch = [];
        for (const o of ops) {
          const lt = o.zHi + MS.lintH;
          if (r.zt <= o.zLo + 0.5 || r.zb >= lt - 0.5) continue;
          if (r.zb >= o.zLo - 0.5 && r.zt <= o.zHi + 0.5) { gp.push([o.a, o.b]); continue; }
          // подоконный ряд: над проёмом блоки ниже — вырез сверху на высоту окна
          if (r.zb < o.zLo - 0.5 && r.zt <= o.zHi + 0.5) { notch.push([o.a, o.b, o.zLo - r.zb]); continue; }
          // ряд с перемычкой: проём — разрыв, на опорах блок с вырезом под конец перемычки
          gp.push([o.a, o.b]);
          if (o.zHi > r.zb + 20) { notch.push([o.a - o.e, o.a, o.zHi - r.zb]); notch.push([o.b, o.b + o.e, o.zHi - r.zb]); }
          else gp.push([o.a - o.e, o.b + o.e]);
          // перемычка — один раз, в ряду, где её низ
          if (w === run.wy[0] && o.zHi >= r.zb - MS.J && o.zHi < r.zt + MS.J) lints.push({ id: o.id, a: o.a - o.e, b: o.b + o.e, z0: o.zHi, z1: lt, mark: o.lint.mark, n: o.lint.n });
        }
        const segs = msSub(span, gp);
        const key = `${w.k}`, pj = prev[key] || [], oj = w.k === 'i' ? (row.wy.o ? row.wy.o.joints : []) : [];
        const pieces = [];
        for (const [a, b] of segs) {
          // узкая щель между проёмом и примыканием — блоком не заполнить
          if (b - a < 100) { out.slivers.push({ run: run.id, row: r.i, k: w.k, a, b }); pieces.push({ a, b, h: r.h, z0: r.zb, t: 'sl' }); continue; }
          for (const [p, q] of msLay(a, b, pj, oj)) {
            const ns = notch.filter(c => c[1] > p + 0.5 && c[0] < q - 0.5).map(c => [Math.max(p, c[0]), Math.min(q, c[1]), c[2]]);
            const len = q - p;
            let t = r.cut ? 'hc' : Math.abs(len - MS.L) < 0.5 ? 'f' : 'c';
            let h = r.h;
            if (ns.length === 1 && ns[0][0] <= p + 0.5 && ns[0][1] >= q - 0.5) { t = 'hc'; h = ns[0][2]; }
            else if (ns.length) t = 'n';
            pieces.push({ a: p, b: q, h, z0: r.zb, t, notch: t === 'n' ? ns : null });
          }
        }
        // над перемычкой, если она кончается внутри ряда, — блоки, подрезанные по высоте
        for (const o of ops) {
          const z0 = o.zHi + MS.lintH + MS.J;
          if (z0 <= r.zb || z0 >= r.zt) continue;
          for (const [a, b] of msSub([Math.max(span[0], o.a - o.e), Math.min(span[1], o.b + o.e)], gaps[`${run.id}:${w.k}:${par}`] || []))
            if (b > a) for (const [p, q] of msLay(a, b, pj, oj)) pieces.push({ a: p, b: q, h: r.zt - z0, z0, t: 'hc', upper: true });
        }
        pieces.sort((m, n) => m.a - n.a || m.z0 - n.z0);
        // вертикальные швы на высоте zz: где встречаются два разных блока (вырезы под перемычку и подоконник учтены)
        const atLevel = zz => {
          const iv = [];
          for (const p of pieces) {
            if (zz < p.z0 - 0.1 || zz > p.z0 + p.h + 0.1) continue;
            const xs = [p.a, p.b, ...(p.notch || []).flatMap(n => [n[0], n[1]])].sort((a, b) => a - b);
            for (let i = 0; i < xs.length - 1; i++) {
              const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
              if (b - a < 0.1) continue;
              const nt = (p.notch || []).find(n => m > n[0] && m < n[1]);
              if (nt && zz > p.z0 + nt[2] + 0.1) continue;
              iv.push({ a, b, p });
            }
          }
          iv.sort((a, b) => a.a - b.a);
          const js = [];
          for (let i = 1; i < iv.length; i++) if (iv[i].p !== iv[i - 1].p && Math.abs(iv[i].a - iv[i - 1].b) < 1) js.push(iv[i].a);
          return [...new Set(js)];
        };
        const joints = atLevel(r.zt - 0.2), bottomJoints = atLevel(r.zb + 0.2);
        // проверка перевязки с рядом ниже: швы низа этого ряда против швов верха нижнего
        let worst = Infinity;
        for (const j of bottomJoints) worst = Math.min(worst, pj.reduce((m, q) => Math.min(m, Math.abs(q - j)), Infinity));
        row.wy[w.k] = { pieces, joints, worst, c0: w.c0, c1: w.c1, w: w.w };
        prev[key] = joints;
      }
      row.lints = lints;
      R.rows.push(row);
    }
    out.runs.push(R);
    // связи в шов на примыканиях встык: несущие к наружным — по две в каждом втором ряду
    if (run.kind !== 'outer') {
      const sp = run.span[1], c0 = run.wy[0].c0, c1 = run.wy[0].c1;
      const ends = run.id === 'XW' ? (tIn ? [] : [sp[0], sp[1]]) : run.id === 'LW' ? (tIn ? [] : [sp[1]]) : [sp[0], sp[1]];
      const n = 2, tr = rows.filter(q => q.i % 2 === 0).map(q => q.i);
      if (ends.length) out.ties.push({ run: run.id, dir: run.dir, c0, c1, ends, n, rows: tr, count: ends.length * n * tr.length });
    }
  }
  // фронтоны: ряды над верхним поясом по контуру ската
  out.gables = (rf.gables || []).map(g => {
    const zBase = g.poly[0][1], apex = Math.max(...g.poly.map(p => p[1]));
    const P = g.poly, u0 = Math.min(...P.map(p => p[0])), u1 = Math.max(...P.map(p => p[0]));
    // контур: левая и правая наклонные стороны — по точкам многоугольника
    const ext = zz => {
      const xs = [];
      for (let i = 0; i < P.length; i++) {
        const [a, b] = [P[i], P[(i + 1) % P.length]];
        if ((a[1] - zz) * (b[1] - zz) <= 0 && a[1] !== b[1]) xs.push(a[0] + (zz - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
    };
    const rows = msRows(zBase, apex), pads = (rf.pads || []).filter(p => p.id === g.id);
    const gw = g.th > 300 ? msWythes(g.th) : [g.th];
    // пятки — бетон по кладке. Над пяткой — гнездо под прогон: его ширина + по 20 мм с боков, до верха фронтона; прогон
    // опускают в гнездо сверху, зазоры — минвата и ленты. По бокам гнезда — блоки, подрезанные по нему, — без пустот: на
    // западном фронтоне за ними тёплый свод, внутренний отделяет свод от холодного чердака. Дверца на чердак — проём и
    // монолитная перемычка до низа пятки, опирание по 250: в рядах, которые проём задевает, — блоки, подрезанные по высоте
    const holes = [], lints = [];
    const purOf = p => (p.pur === 'V' ? [rf.purV, ...(p.step ? [rf.purE] : [])] : p.pur === 'E' ? [rf.purE] : (rf.purS || []).filter(q => 'S' + q.id === p.pur)).filter(Boolean);
    for (const p of pads) {
      const top = p.step ? p.step.z1 : p.z1, ps = purOf(p);
      if (!ps.length) { holes.push({ a: p.y0, b: p.y1, z0: p.z0, z1: apex + 10, top, t: 'pad' }); continue; }
      holes.push({ a: p.y0, b: p.y1, z0: p.z0, z1: top, top, t: 'pad' });
      const s0 = Math.max(p.y0, Math.min(...ps.map(q => q.y0)) - MS.purGap), s1 = Math.min(p.y1, Math.max(...ps.map(q => q.y1)) + MS.purGap);
      holes.push({ a: s0, b: s1, z0: p.z1, z1: apex + 10, t: 'slot', pad: p, gap: MS.purGap, pur: ps.map(q => ({ y0: q.y0, y1: q.y1, z0: q.z0, z1: q.z1, b: q.b, h: q.h })) });
    }
    // решётки проветривания чердака — проём в кладке, над ним два Ø8 в шов
    for (const gr of (rf.grilles || []).filter(q => q.gable === g.id)) holes.push({ a: gr.y - gr.w / 2, b: gr.y + gr.w / 2, z0: gr.z, z1: gr.z + gr.h, t: 'grille' });
    if (rf.door && rf.door.gable === g.id) {
      const dr = rf.door, dl = dr.lint || { y0: dr.y0 - 250, y1: dr.y1 + 250, z0: dr.z1, z1: dr.z1 + MS.lintH };
      holes.push({ a: dr.y0, b: dr.y1, z0: dr.z0, z1: dr.z1, t: 'door' });
      holes.push({ a: dl.y0, b: dl.y1, z0: dl.z0, z1: dl.z1, t: 'lint' });
      // бетон — шириной как пятка, по бокам пластины блока 50 мм; в развёртке — вся перемычка
      lints.push({ a: dl.y0, b: dl.y1, z0: dl.z0, z1: dl.z1, x0: dl.x0, x1: dl.x1, mark: 'монолитная', n: 1, rc: true });
    }
    const G = { id: g.id, name: g.name, th: g.th, poly: g.poly, rows: [], holes, lints, u0, u1, zBase, apex };
    const prev = {};
    for (const r of rows) {
      const lo = ext(r.zb + 0.5), hi = ext(Math.min(r.zt, apex) - 0.5);
      if (!lo) continue;
      const row = { i: r.i, zb: r.zb, zt: r.zt, h: r.h, wy: {}, lo, hi };
      gw.forEach((w, wi) => {
        const k = wi === 0 ? (gw.length > 1 ? 'o' : 's') : 'i';
        const hs = holes.filter(hh => r.zt > hh.z0 + 0.5 && r.zb < hh.z1 - 0.5);
        const segs = msSub([lo[0], lo[1]], hs.map(hh => [hh.a, hh.b])), pj = prev[k] || [], oj = k === 'i' ? (row.wy.o ? row.wy.o.joints : []) : [];
        const pieces = [];
        const kind = (p, q, z0, h) => (!hi || p < hi[0] - 0.5 || q > hi[1] + 0.5 ? 'd' : h < MS.H - 1 ? 'hc' : Math.abs(q - p - MS.L) < 0.5 ? 'f' : 'c');
        for (const [a, b] of segs) for (const [p, q] of msLay(a, b, pj, oj)) pieces.push({ a: p, b: q, h: r.h, z0: r.zb, t: kind(p, q, r.zb, r.cut ? 0 : r.h) });
        // в разрывах: что ряд держит под пяткой, под дверцей и над её перемычкой — подрезанные по высоте куски
        const us = [...new Set(hs.flatMap(hh => [hh.a, hh.b]).map(u => Math.min(lo[1], Math.max(lo[0], u))))].sort((m, n) => m - n);
        for (let j = 0; j < us.length - 1; j++) {
          const u0 = us[j], u1 = us[j + 1], um = (u0 + u1) / 2;
          if (u1 - u0 < 1) continue;
          const cov = hs.filter(hh => um > hh.a && um < hh.b).map(hh => [Math.max(r.zb, hh.z0), Math.min(r.zt, hh.z1)]).sort((m, n) => m[0] - n[0]);
          if (!cov.length) continue;
          let zc = r.zb;
          for (const [c0, c1] of [...cov, [r.zt, r.zt]]) {
            if (c0 - zc >= 30) pieces.push({ a: u0, b: u1, h: c0 - zc, z0: zc, t: kind(u0, u1, zc, c0 - zc), hole: true });
            zc = Math.max(zc, c1);
          }
        }
        pieces.sort((m, n) => m.a - n.a || m.z0 - n.z0);
        // косые блоки — с контуром по скату
        for (const p of pieces) if (p.t === 'd') { p.poly = msClip([[p.a, p.z0], [p.b, p.z0], [p.b, p.z0 + p.h], [p.a, p.z0 + p.h]], g.poly); p.area = msArea(p.poly); }
        // узкий кусок над пяткой у гнезда (уже minP) отдельно не режут: соседний блок ряда — с вырезом под пятку, заходит
        // над ней до гнезда. Контур — «Г», по скату обрезан
        const zT = r.zb + r.h;
        // щель уже 30 мм у проёма или пятки — клей или пена, не кусок блока
        for (const p of pieces) if (p.b - p.a < 30) p.gone = true;
        const clipR = (a, b, z0, z1) => msClip([[a, z0], [b, z0], [b, z1], [a, z1]], g.poly);
        for (const p of pieces.filter(q => q.hole && !q.gone && q.b - q.a < MS.minP)) {
          const nb = pieces.find(q => !q.hole && !q.gone && q.z0 <= r.zb + 0.5 && (Math.abs(q.b - p.a) < 1 || Math.abs(q.a - p.b) < 1));
          if (!nb) continue;
          const L0 = Math.abs(nb.b - p.a) < 1, wP = p.b - p.a, wN = nb.b - nb.a;
          // блок с вырезом: не длиннее блока; если вместе длиннее — сосед короче, блок с вырезом стоит на кладке 150 мм
          let s = L0 ? nb.a : nb.b;
          if (wP + wN > MS.L) { const keep = Math.max(MS.minP, wN - 150); s = L0 ? nb.a + keep : nb.b - keep; }
          const shp = L0 ? [[s, r.zb], [p.a, r.zb], [p.a, p.z0], [p.b, p.z0], [p.b, zT], [s, zT]]
            : [[p.a, p.z0], [p.b, p.z0], [p.b, r.zb], [s, r.zb], [s, zT], [p.a, zT]];
          const nn = { a: L0 ? s : p.a, b: L0 ? p.b : s, h: r.h, z0: r.zb, t: 'd', notch: true, poly: msClip(shp, g.poly) };
          nn.area = msArea(nn.poly);
          if (L0 ? s > nb.a + 1 : s < nb.b - 1) {
            if (L0) nb.b = s; else nb.a = s;
            if (nb.t === 'd' || nb.poly) { nb.poly = clipR(nb.a, nb.b, nb.z0, nb.z0 + nb.h); nb.area = msArea(nb.poly); nb.t = 'd'; } else nb.t = 'c';
          } else nb.gone = true;
          p.gone = true; pieces.push(nn);
        }
        pieces.sort((m, n) => m.a - n.a || m.z0 - n.z0);
        const joints = [];
        for (let i = 1; i < pieces.length; i++) if (Math.abs(pieces[i].a - pieces[i - 1].b) < 1 && pieces[i].z0 <= r.zb + 0.5 && pieces[i - 1].z0 <= r.zb + 0.5) joints.push(pieces[i].a);
        row.wy[k] = { pieces: pieces.filter(p => !p.gone && (p.t !== 'd' || p.area > 2000)), joints, w };
        prev[k] = joints;
      });
      G.rows.push(row);
    }
    // итог по фронтону: ряды, блоки целые и резаные — для ведомости
    const ps = G.rows.flatMap(rw => Object.values(rw.wy).flatMap(q => q.pieces));
    G.n = { rows: G.rows.length, full: ps.filter(p => p.t === 'f').length, d: ps.filter(p => p.t === 'd').length, hc: ps.filter(p => p.t === 'hc').length, c: ps.filter(p => p.t === 'c').length, all: ps.length };
    return G;
  });
  // подсчёт блоков: целые; резанные по длине — раскладываем по блокам; по высоте и косые — по полосам
  const pack = (items, cap) => {
    const bins = [];
    for (const v of items.slice().sort((a, b) => b - a)) {
      const bn = bins.find(q => q + v + MS.kerf <= cap + 0.5);
      if (bn != null) bins[bins.indexOf(bn)] += v + MS.kerf; else bins.push(v);
    }
    return bins.length;
  };
  const tally = {};
  const add = (w, p) => {
    const t = tally[w] || (tally[w] = { w, full: 0, lc: [], hc: [], pieces: 0 });
    t.pieces++;
    const len = p.b - p.a;
    if (p.t === 'sl') return;
    if (p.t === 'f') t.full++;
    else if (p.t === 'hc') t.hc.push(p.h);
    else t.lc.push(len);                       // по длине, с вырезом под перемычку, косые у фронтонов
  };
  for (const R of out.runs) for (const row of R.rows) for (const k of Object.keys(row.wy)) for (const p of row.wy[k].pieces) add(row.wy[k].w, p);
  for (const G of out.gables) for (const row of G.rows) for (const k of Object.keys(row.wy)) for (const p of row.wy[k].pieces) add(row.wy[k].w, p);
  out.blocks = Object.values(tally).sort((a, b) => b.w - a.w).map(t => {
    const nl = pack(t.lc, MS.L), nh = pack(t.hc, MS.H);
    const need = t.full + nl + nh;
    return { w: t.w, full: t.full, cutL: t.lc.length, cutH: t.hc.length, need, buy: Math.ceil(need * 1.03), v: need * MS.L * MS.H * t.w / 1e9 };
  });
  // перевязка: где не удалось развести швы на 120 мм
  for (const R of out.runs) for (const row of R.rows) for (const k of Object.keys(row.wy)) {
    const q = row.wy[k];
    if (q.worst < MS.minOff - 0.5 && row.i > 1) out.warn.push({ run: R.id, row: row.i, k, d: Math.round(q.worst) });
  }
  // армирование Ø8 в штробах: первый и пятый ряд наружных и несущих стен, ряд под каждым окном
  out.rebar = { rows: [1, 5] };
  out.tieCount = out.ties.reduce((q, t) => q + t.count, 0);
  out.tieBear = out.ties.filter(t => t.run === 'XW' || t.run === 'LW').reduce((q, t) => q + t.count, 0);
  return out;
}

// порядовка считается ~0,1 с — для сметы и плана держим последние результаты
const MS_CACHE = new Map();
function msPlanCached(L, fd) {
  const key = [L.T, L.pur || 'boards', fd.z.beltTop, fd.z.xpsBot, fd.z.xpsTop, fd.o.base].join('|');
  if (!MS_CACHE.has(key)) { if (MS_CACHE.size > 6) MS_CACHE.clear(); MS_CACHE.set(key, msPlan(L, fd)); }
  return MS_CACHE.get(key);
}
// ==MS END==

// ==EL START==
// вариант электрощита: с резервом от генератора (резервная шина и перекидной рубильник) или без него — выбор в листе
// «Электрощит»; меняет группы, фазы, щит, кабели, смету и проверки. По умолчанию — с генератором
const ELV = { gen: true };
/* ---------- Электрощит: однолинейная схема, сборка на DIN-рейках, кабельный журнал ----------
   Группы и защита — из модели электрики. Длины линий — по трассам от щита через потолок к ближайшей точке, с запасом 15 %.
   Сечения проверены по допустимому току (ПУЭ, табл. 1.3.4: трёхжильный кабель в трубе или в штробе) и по падению
   напряжения — по участкам трассы: свет — поровну на светильники, приборы — по паспортной мощности, розетки — вся
   расчётная нагрузка линии в самой дальней точке. Предел — 3 % для света и 5 % для остального от начала установки
   (ГОСТ Р 50571.5.52, прил. G, для домов от сети 0,4 кВ): это щит учёта, поэтому к каждой линии добавлен ввод W0 от него
   до щита дома. Ширина аппаратов — в модулях по 17,5 мм. */
const ELP = {
  rho: 0.0225, cos: 0.95, U: 230, U3: 400, dUmax: 3, dUmaxP: 5, HC: ENV.h * 1000,
  // ввод от щита учёта: медь 5×10, длина — уточнить по месту
  feed: { cable: '5×10', S: 10, len: 15, mark: 'ВБбШв' },
  light: ['L1', 'L2', 'L3', 'outL'],                  // линии света: для них предел 3 %
  // нагреватели (ТЭН) — cos φ = 1: чайник и плиты над столешницей, духовка, водонагреватель, конвекторы, полотенцесушители
  heat: ['top', 'oven', 'dhw', 'conv', 'convB', 'convK', 'towel'],
  Iz: { '1,5': 15, '2,5': 21, '4': 27, '6': 34, '10': 50 },
  boxes: [[72, 4, 18], [96, 4, 24], [120, 5, 24]], reserve: 0.15,   // свободно — не меньше 15 % модулей, с округлением до модуля
  // дифзащита — везде тип A: у техники с электроникой (импульсные блоки, инверторы) утечка пульсирующая, тип AC её может не увидеть
  typeA: true,
  // обычные розетки сухих комнат и кухни: их можно собрать под общее УЗО
  groupable: ['liv', 'r1', 'r2', 'r3', 'top', 'oven', 'towel', 'xmas', 'dhw'],
  short: { L1: 'Свет: кухня-гостиная, холл, прихожая', L2: 'Свет: комнаты, гардероб, бра', L3: 'Свет санузлов и котельной',
    top: 'Розетки над столешницей', hob: 'Варочная панель', oven: 'Духовой шкаф', dw: 'Посудомоечная машина', fridge: 'Холодильник и вытяжка',
    liv: 'Розетки гостиной', r1: 'Розетки комнаты №1', r2: 'Розетки комнаты №2', r3: 'Розетки комнаты №3', bath: 'Розетки санузлов', wash: 'Стиральная машина',
    dry: 'Сушильная машина', ek: 'Электрокотёл', dhw: 'Водонагреватель', conv: 'Конвекторы спален', convB: 'Конвектор котельной', convK: 'Конвекторы кухни и прихожей',
    towel: 'Полотенцесушители', ac: 'Кондиционеры', outL: 'Уличный свет', mvhr: 'Рекуператор', bio: 'Станция биоочистки', outS: 'Уличные розетки', xmas: 'Гирлянды',
    lv: 'Слаботочный щит', misc: 'Розетки: прихожая, холл, котельная' },
  rooms: { kitchen: 'кухня-гостиная', hall: 'холл', entry: 'прихожая', boiler: 'котельная', room1: 'комната №1', room2: 'комната №2', room3: 'комната №3',
    bath1: 'с/у с ванной', bath2: 'с/у с душем', wardrobe: 'гардероб', out: 'улица' }
};
// трасса линии: от щита вверх под потолок, к ближайшей точке, от неё — к следующей; спуски к точкам — по стене.
// Участки — для падения напряжения: подъём от щита, перегон по потолку, спуск к точке и подъём обратно (у последней —
// только спуск); ток участка — сумма нагрузок точек дальше по линии. Запас 15 % и 0,3 м на разделку у каждой точки
function elecRoute(L, gr) {
  const E = L.sys.elec, pn = L.utils.panel, HC = ELP.HC;
  const pts = E.devices.filter(d => d.g === gr.n && !['panel', 'gen'].includes(d.k));
  if (!pts.length) return { len: 0, order: [], seg: [] };
  let cur = { x: pn.x, y: pn.y };
  const seg = [{ mm: HC - 1200, from: 0 }], rest = pts.slice(), order = [];
  while (rest.length) {
    let bi = 0, bd = Infinity;
    rest.forEach((d, i) => { const dd = Math.abs(d.x - cur.x) + Math.abs(d.y - cur.y); if (dd < bd) { bd = dd; bi = i; } });
    const d = rest.splice(bi, 1)[0], k = order.length;
    const drop = d.k === 'L' ? 300 : Math.max(300, HC - (d.h || 300));
    seg.push({ mm: bd, from: k, h: true }, { mm: drop, from: k, tail: 300 });          // h — перегон над потолком
    if (rest.length) seg.push({ mm: drop, from: k + 1 });
    order.push(d); cur = d;
  }
  for (const s of seg) s.m = s.mm * 1.15 / 1000 + (s.tail || 0) / 1000;
  return { len: sum(seg.map(s => s.m)), order, seg };
}
function elecLineLen(L, gr) { return elecRoute(L, gr).len; }
// сколько кабеля идёт над потолком и по чердаку — там перекрытие и подшивка деревянные, кабель — в стальной трубе
function elecSteelLen(L) { return sum(L.sys.elec.groups.map(g => sum(elecRoute(L, g).seg.filter(s => s.h).map(s => s.m)))); }
// нагрузка по точкам линии, А: свет — поровну на светильники и вентиляторы; приборы с мощностью в подписи — по ней;
// если на линии есть розетки — вся расчётная нагрузка в самой дальней точке: где включат чайник или инструмент, заранее не известно
function elecLoads(order, Ib) {
  const n = order.length, LIGHT = ['L', 'lw', 'wl', 'fan'];
  if (!n) return [];
  if (order.some(d => ['s', 's2', 'ws'].includes(d.k))) return order.map((d, i) => (i === n - 1 ? Ib : 0));
  const lt = order.filter(d => LIGHT.includes(d.k)).length;
  if (lt) return order.map(d => (LIGHT.includes(d.k) ? Ib / lt : 0));
  const W = order.map(d => { const m = String(d.note || '').match(/(\d+)\s*Вт/); return m ? +m[1] : 0; });
  if (W.every(w => w > 0)) { const s = sum(W); return W.map(w => Ib * w / s); }
  return order.map(() => Ib / n);
}
// защита группы из строки модели: автомат или дифавтомат, кривая, ток, полюса; УЗО к автомату
function elecProt(g) {
  const s = g.prot, m = s.match(/(дифавтомат|автомат)\s+([BCD])(\d+)(?:\s+(\d)P)?/), r = s.match(/УЗО(?:\s+(\d)P)?\s+(\d+)\s*А/), d = s.match(/(\d+)\s*мА/);
  const out = { kind: m && m[1] === 'дифавтомат' ? 'qfd' : 'qf', curve: m ? m[2] : 'C', In: m ? +m[3] : 16, poles: m && m[4] ? +m[4] : 1, dI: d ? +d[1] : 0 };
  if (r) out.rcd = { In: +r[2], poles: g.two || g.three ? 4 : +(r[1] || 2), dI: d ? +d[1] : 30 };
  return out;
}
// Падение напряжения на вводе W0 по фазам, %. Ноль общий, токи фаз сдвинуты на 120°, cos φ = 1, поэтому для фазы k:
// ΔU = R·(2·Ik − ½·(сумма двух других)) — при ровных фазах это R·I, при одной загруженной фазе — 2·R·I.
// Проверяем по худшему допустимому режиму: одна фаза на пределе вводного автомата (25 А), две другие пустые —
// ΔU = 2·R·25 А; по нему же — до какой длины можно удлинить ввод. Для сведения — тяжёлые часы модели (котёл вкл/выкл)
function elecFeedDrop(E) {
  const F0 = ELP.feed, R0 = ELP.rho * F0.len / F0.S, PH = ['L1', 'L2', 'L3'];
  const dU = { L1: 0, L2: 0, L3: 0 }, at = {}, cur = {};
  for (const s of (E.scen || []).filter(q => q.ph)) {
    const step = s.ekOn ? (E.ek || 0) / 3 : 0;
    const I = Object.fromEntries(PH.map(k => [k, (s.ph[k] + step) * 1000 / ELP.U]));
    for (const k of PH) {
      const o = PH.filter(q => q !== k), d = Math.max(0, R0 * (2 * I[k] - 0.5 * (I[o[0]] + I[o[1]]))) / ELP.U * 100;
      if (d > dU[k]) { dU[k] = d; at[k] = s.id; cur[k] = I[k]; }
    }
  }
  const In = E.inputA || 25, dUmaxW = 2 * R0 * In / ELP.U * 100;
  return { R: R0, dU, at, I: cur, len: F0.len, cable: F0.cable, S: F0.S, In, dUmaxW, dUw: { L1: dUmaxW, L2: dUmaxW, L3: dUmaxW } };
}
function elecPanel(L) {
  const E = L.sys.elec, pn = L.utils.panel, P = ELP;
  const sect = c => c.split('×')[1];
  const W0 = elecFeedDrop(E);
  // ---- линии ----
  const lines = E.groups.map(g => {
    const pr = elecProt(g), Sx = sect(g.cable), S = parseFloat(Sx.replace(',', '.'));
    const R = elecRoute(L, g), len = Math.ceil(R.len);
    const Ib = g.three ? g.p * 1000 / (Math.sqrt(3) * P.U3) : g.two ? g.p * 1000 / 2 / P.U : g.p * 1000 / (P.U * (P.heat.includes(g.key) ? 1 : P.cos));
    const kU = (g.three ? Math.sqrt(3) / P.U3 : 2 / P.U) * P.rho / S * 100, I = elecLoads(R.order, Ib), f = R.len > 0 ? len / R.len : 1;
    const dUend = kU * len * Ib;                                                    // вся нагрузка — в конце линии
    const dU = kU * f * sum(R.seg.map(s => s.m * sum(I.slice(s.from))));           // по участкам
    const dUlim = P.light.includes(g.key) ? P.dUmax : P.dUmaxP;
    // от щита учёта: ввод W0 по фазе (фазам) этой линии и сама линия
    const dUin = Math.max(...g.phase.split('+').map(k => W0.dUw[k] || 0)), dUt = dU + dUin;
    const Iz = P.Iz[Sx] || 21;
    // короткое замыкание фаза–ноль в конце линии: петля — фаза и ноль линии и ввода W0; чтобы автомат отключил мгновенно
    // (расцепитель-«электромагнит»), ток должен быть не меньше верхней границы: B — 5·In, C — 10·In, D — 20·In.
    // Отсюда — какое сопротивление петли сети до щита учёта допустимо (zExt); фазу–землю отключает и УЗО 30 мА
    const rL = 2 * P.rho * len / S, kM = { B: 5, C: 10, D: 20 }[pr.curve] || 10, zExt = P.U / (kM * pr.In) - P.rho * 2 * P.feed.len / P.feed.S - rL;
    const rooms = [...new Set(E.devices.filter(d => d.g === g.n && d.room).map(d => P.rooms[d.room] || d.room))];
    return { n: g.n, key: g.key, W: 'W' + g.n, name: P.short[g.key] || g.name, full: g.name, phase: g.phase, bus: g.res ? 'res' : 'main', p: g.p,
      pr, cable: g.cable, S, len, Ib, Iz, dU: dUt, dUown: dU, dUin, dUend, dUlim, okI: Ib <= pr.In + 1e-6 && pr.In <= Iz, okU: dUt <= dUlim + 1e-9, rooms, points: g.points, typeA: P.typeA === true || P.typeA.includes(g.key),
      rL, kM, zExt, Ikm: kM * pr.In };
  });
  // до какой длины ввода все линии остаются в пределе
  W0.lenMax = W0.len * Math.min(...lines.filter(l => l.dUin > 1e-6).map(l => Math.max(0, l.dUlim - l.dUown) / l.dUin));
  W0.worst = lines.reduce((m, l) => (l.dUin > 1e-6 && (l.dUlim - l.dUown) / l.dUin < (m.dUlim - m.dUown) / m.dUin ? l : m), lines.find(l => l.dUin > 1e-6) || lines[0]);
  const byKey = k => lines.find(l => l.key === k);
  // ---- аппараты: ввод, резервная шина, основная ----
  const dev = [];
  const A = (id, kind, mod, name, rating, sec, line = null, sub = '') => dev.push({ id, kind, mod, name, rating, sec, line, sub });
  const outL = byKey('outL'), dhw = byKey('dhw'), ek = byKey('ek');
  A('QS1', 'qs', 3, 'Выключатель нагрузки', '3P 40 А', 'in', null, 'ввод');
  A('FV1', 'spd', 4, 'УЗИП', 'кл. II, 3P+N', 'in', null, 'от грозы');
  // клемма PE рядом с УЗИП — главная заземляющая: сюда контур и «земля» УЗИП коротким проводом, отсюда перемычка на шину PE
  A('XT1', 'pet', 1, 'Клемма PE', '16 мм²', 'in', null, 'главная заземляющая');
  for (const k of [1, 2, 3]) A('KV' + k, 'vr', 2, 'Реле напряжения', `L${k} 40 А`, 'in', null, `фаза L${k}`);
  A('KA1', 'pw', 3, 'Реле приоритета', '3 фазы', 'in', ek ? ek.n : null, 'котёл — первым');
  if (E.gen) A('SA1', 'sa', 3, 'Переключатель', 'I–0–II 2P 63 А', 'in', null, 'сеть — генератор');
  if (outL) A('KL1', 'kl', 1, 'Фотореле', '16 А', 'in', outL.n, `гр. ${outL.n}`);
  if (dhw) A('KT1', 'kt', 1, 'Таймер', '16 А', 'in', dhw.n, `гр. ${dhw.n}`);
  const forLine = (l, sec) => {
    const pr = l.pr;
    if (pr.kind === 'qfd') { A('QFD' + l.n, 'qfd', 2, 'Дифавтомат', `${pr.curve}${pr.In} ${pr.dI} мА${l.typeA ? ' A' : ''}`, sec, l.n, l.name); return; }
    A('QF' + l.n, 'qf' + pr.poles, pr.poles, 'Автомат', `${pr.curve}${pr.In}${pr.poles > 1 ? ` ${pr.poles}P` : ''}`, sec, l.n, l.name);
    if (pr.rcd) A('QD' + l.n, 'rcd' + pr.rcd.poles, pr.rcd.poles, 'УЗО', `${pr.rcd.poles}P ${pr.rcd.In} А ${pr.rcd.dI} мА A`, sec, l.n, l.name);
  };
  for (const l of lines.filter(q => q.bus === 'res')) forLine(l, 'res');
  // кросс-модуль: фазы после реле и N резерва раздаются отсюда — каждому аппарату свой провод, без скруток; стоит рядом с резервной шиной
  A('XD1', 'xd', 4, 'Кросс-модуль', '4×7 100 А', 'in', null, E.gen ? 'L1–L3 после реле, N резерва' : 'L1–L3 после реле');
  // с генератором — на рейке продолжения резерва; без него — своя рейка под вводом (там же потом место под SA1 и резерв)
  dev[dev.length - 1].at = E.gen ? 'res' : 'xd';
  for (const l of lines.filter(q => q.bus === 'main' && q.pr.rcd)) forLine(l, 'main');
  for (const ph of ['L1', 'L2', 'L3']) for (const l of lines.filter(q => q.bus === 'main' && !q.pr.rcd && q.phase === ph)) forLine(l, 'main');
  const used = sum(dev.map(d => d.mod));
  // ---- щит: ввод и резервная шина — каждая на своей рейке, остальное подряд; аппарат не разрывают ----
  const blk = d => d.at || (d.sec !== 'main' ? d.sec : (lines.find(l => l.n === d.line) || {}).pr.rcd ? 'big' : 'ph' + lines.find(l => l.n === d.line).phase);
  const blocks = [];
  for (const d of dev) { const b = blk(d); if (!blocks.length || blocks[blocks.length - 1].id !== b) blocks.push({ id: b, sec: d.sec, items: [] }); blocks[blocks.length - 1].items.push(d); }
  // split — если целыми блоками рядов не хватает: блок основной шины можно продолжить на следующей рейке
  // (у каждой части своя гребёнка от кросс-модуля); автомат и его УЗО не разрываются
  const railsFor = ([m, rows, per], split) => {
    const rails = []; let cur = null;
    const fresh = sec => { cur = { items: [], used: 0, sec }; rails.push(cur); };
    for (const b of blocks) {
      const w = sum(b.items.map(d => d.mod));
      // ввод и резервная шина — каждая с новой рейки; блок основной шины — целиком, если влезает
      if (!cur || b.sec !== 'main' || cur.sec !== 'main' || (!split && cur.used + w > per && w <= per)) fresh(b.sec);
      for (let i = 0; i < b.items.length; i++) {
        const d = b.items[i], nx = b.items[i + 1], pair = nx && /^rcd/.test(nx.kind) && nx.line === d.line ? nx.mod : 0;
        if (cur.used + d.mod + pair > per) fresh(b.sec);
        cur.items.push(d); cur.used += d.mod;
      }
    }
    return rails.length <= rows ? rails : null;
  };
  let box = null, rails = null;
  for (const b of P.boxes) { const r = railsFor(b) || railsFor(b, true); if (r && b[0] - used >= Math.round(b[0] * P.reserve)) { box = { m: b[0], rows: b[1], per: b[2] }; rails = r; break; } }
  if (!box) { const b = P.boxes[P.boxes.length - 1]; box = { m: b[0], rows: b[1], per: b[2] }; rails = railsFor([b[0], 99, b[2]]); }
  // кросс-модуль один на рейке продолжения резервной шины — к правому краю, под переключателем SA1:
  // провода от реле и SA1 спускаются к нему по свободному краю рейки 2, не через аппараты
  for (const r of rails) if (r.items.length === 1 && r.items[0].kind === 'xd') r.lead = box.per - r.used;
  while (rails.length < box.rows) rails.push({ items: [], used: 0, sec: 'spare' });
  // ---- кабели ----
  const gen = E.devices.find(d => d.k === 'gen');
  const lenG = gen ? Math.ceil(((Math.abs(gen.x - pn.x) + Math.abs(gen.y - pn.y) + (P.HC - 1200) + (P.HC - (gen.h || 600))) * 1.15) / 1000 + 1) : 0;
  const cab = {};
  for (const l of lines) cab[l.cable] = (cab[l.cable] || 0) + l.len;
  if (lenG) cab['3×4'] = (cab['3×4'] || 0) + lenG;
  const feeds = [{ W: 'W0', name: 'Ввод от щита учёта', cable: P.feed.cable, mark: P.feed.mark, len: P.feed.len, note: `в земле — в трубе ПНД 63 на 0,7 м; длину уточнить по месту. ΔU — при худшем перекосе: одна фаза на ${W0.In} А, две пустые; так все линии в пределе, пока ввод не длиннее ~${Math.floor(W0.lenMax)} м`, dU: W0.dUmaxW },
    ...(gen ? [{ W: 'WG', name: 'От вводной вилки генератора', cable: '3×4', mark: 'ВВГнг-LS', len: lenG, note: 'вилка 32 А IP44 на южном фасаде; защищает автомат генератора, не больше 25 А' }] : [])];
  // ---- комплектация для сметы ----
  const cnt = f => dev.filter(f).length;
  const boxKey = { 72: 'panelBox72', 96: 'panelBox96', 120: 'panelBox120' }[box.m] || 'panelBox96';
  const bom = [[boxKey, 1, `${box.rows} ${box.rows < 5 ? 'ряда' : 'рядов'} по ${box.per}, занято ${used}`], ['qsIn', 1, 'ввод'], ['spd', 1, 'после выключателя ввода'], ['peTerm', cnt(d => d.kind === 'pet'), 'у УЗИП: контур, УЗИП, перемычка на шину PE'], ['vRelay', cnt(d => d.kind === 'vr'), 'по одному на фазу'],
    ['prioRelay', 1, 'котёл отключается первым при перегрузе'], ['genSwitch', E.gen ? 1 : 0, 'резервная шина: сеть или генератор'], ['genInlet', gen ? 1 : 0, `генератор до ${E.gen ? E.gen.kw : 0} кВт`],
    ['photoRelay', outL || dhw ? 1 : 0, 'фотореле уличного света и таймер водонагревателя'],
    ['brk1', cnt(d => d.kind === 'qf1'), ''], ['rcbo', cnt(d => d.kind === 'qfd' && !/ A$/.test(d.rating)), ''], ['rcboA', cnt(d => d.kind === 'qfd' && / A$/.test(d.rating)), 'на всех линиях, свет тоже'],
    ['brk2', cnt(d => d.kind === 'qf2'), ''], ['brk3', cnt(d => d.kind === 'qf3'), ''], ['rcd2', cnt(d => d.kind === 'rcd2'), ''], ['rcd4', cnt(d => d.kind === 'rcd4'), 'варочная и котёл'],
    ['crossMod', 1, E.gen ? 'L1–L3 от реле к автоматам и N резерва — без скруток' : 'L1–L3 от реле к автоматам — без скруток'], ['combBus', 1, ''], ['panelWire', 1, 'ПуГВ 6, 2,5 и 1,5 мм² внутри щита, 2×0,75 к котлу']].filter(q => q[1] > 0);
  // ---- фазы ----
  const lim = E.inputA * P.U / 1000;
  const phases = ['L1', 'L2', 'L3'].map(k => ({ k, kw: E.phases[k], lines: lines.filter(l => l.phase.includes(k)).map(l => l.n), lim }));
  // ---- если собрать обычные розетки под общее УЗО: по фазам, где таких линий хотя бы две ----
  const grp = {};
  for (const l of lines.filter(q => q.bus === 'main' && q.pr.kind === 'qfd' && P.groupable.includes(q.key))) (grp[l.phase] = grp[l.phase] || []).push(l.n);
  const rcdAlt = Object.entries(grp).filter(([, v]) => v.length >= 2).map(([ph, v]) => ({ ph, lines: v }));
  const nAlt = sum(rcdAlt.map(q => q.lines.length));
  const checks = {
    I: lines.filter(l => !l.okI).map(l => l.n), U: lines.filter(l => !l.okU).map(l => l.n),
    dUmax: Math.max(...lines.map(l => l.dU)), dUline: lines.reduce((m, l) => (l.dU / l.dUlim > m.dU / m.dUlim ? l : m), lines[0]),
    gen: E.gen ? { kw: E.gen.kw, load: E.gen.load, inst: E.pRes, ok: E.gen.load <= E.gen.kw } : null,
    // КЗ: самая требовательная линия задаёт, какой должна быть петля фаза–ноль сети у щита учёта; от генератора ток КЗ —
    // всего ~3 его номинальных, мгновенно автоматы резерва не отключат: от поражения защищает дифзащита 30 мА
    kz: (() => { const w = lines.reduce((m, l) => (l.zExt < m.zExt ? l : m), lines[0]), Ig = E.gen ? E.gen.kw * 1000 / P.U : 0, Ikg = 3 * Ig, res = lines.filter(l => l.bus === 'res');
      return { zMax: w.zExt, line: w, zB: (P.U / (5 * w.pr.In) - P.rho * 2 * P.feed.len / P.feed.S - w.rL), gen: !E.gen ? null : { Ig, Ik: Ikg, mag: res.filter(l => l.Ikm <= Ikg).map(l => l.W), slow: res.filter(l => l.Ikm > Ikg).map(l => l.W) } }; })(),
    // нагрузка по фазам в тяжёлые часы — без котла: его реле приоритета снимает первым; и весь ввод — не больше 15 кВт
    // вместе с теми ступенями котла, что реле ему оставило
    ph: (() => { const S = E.scen.filter(s => s.ph); const w = S.reduce((m, s) => (s.phMax > m.phMax ? s : m), S[0]);
      const t = S.reduce((m, s) => (s.base > m.base ? s : m), S[0]);
      return { ok: S.every(s => s.phOk && s.inOk), max: w.phMax, scen: w, phase: ['L1', 'L2', 'L3'].reduce((m, k) => (w.ph[k] > w.ph[m] ? k : m), 'L1'), lim: E.phLim,
        inOk: S.every(s => s.inOk), base: t.base, baseScen: t, input: E.input,
        ek: S.map(s => ({ id: s.id, on: s.ekOn, kwOn: s.ekOnKW, steps: s.ekSteps, kw: s.ekLeft, by: s.ekBy, total: s.base + s.ekOnKW, totalSt: s.base + s.ekLeft })) }; })()
  };
  return { lines, dev, used, box, rails, cab, feeds, bom, phases, checks, rcdAlt: { groups: rcdAlt, n: nAlt }, input: { kw: E.input, A: E.inputA }, gen: E.gen, panel: pn, w0: W0 };
}
// ==EL END==

// ==LV START==
/* ---------- Слаботочный щит: шкаф 19" 6U в котельной рядом с электрощитом ----------
   От щита — кабели UTP cat.5e звездой, у каждой точки свой кабель. В шкафу: патч-панель, коммутатор с PoE для точек
   Wi-Fi и домофона, видеорегистратор со своими портами PoE для камер, роутер, терминал оператора, контроллер умного дома,
   блок розеток. ИБП и розетка 230 В — на полке под шкафом. Питание — своя линия резервной шины электрощита (см. `feed`). */
const LVP = {
  rooms: { kitchen: 'кухня-гостиная', hall: 'холл', entry: 'прихожая', boiler: 'котельная', room1: 'комната №1', room2: 'комната №2', room3: 'комната №3',
    bath1: 'с/у с ванной', bath2: 'с/у с душем', wardrobe: 'гардероб', out: 'улица' },
  corner: { NW: 'северо-западный угол', NE: 'северо-восточный угол', SE: 'юго-восточный угол', SW: 'юго-западный угол', S: 'у входной двери' },
  pref: { cam: 'CAM', ap: 'AP', door: 'DP', mon: 'MON', lan: 'LAN' },
  what: { cam: 'Камера', ap: 'Точка Wi-Fi', door: 'Вызывная панель домофона', mon: 'Монитор домофона', lan: 'Интернет-розетка' },
  // питание по кабелю, Вт — типично для таких устройств
  poe: { cam: 6, ap: 10, door: 6, mon: 8, lan: 0 },
  // сами устройства шкафа без PoE, Вт
  load: { SW: 8, NVR: 10, HDD: 6, RT: 8, ONT: 6, HA: 6 },
  ppPorts: 24, swPoe: 8, swBudget: 63, nvrPoe: 8, nvrBudget: 75,
  // ИБП 850 ВА: аккумулятор 12 В 9 А·ч, на нагрузку отдаёт примерно 55 % ёмкости
  ups: { va: 850, w: 480, wh: 12 * 9 * 0.55 },
  // запись: 4 Мп H.265 — около 2,5 Мбит/с с камеры круглосуточно; диск 2 ТБ
  rec: { mbps: 2.5, tb: 2 }
};
// длина: от щита по потолку до точки и вниз, с запасом — как у остальных слаботочных линий
const lvRun = (d, lv) => (Math.abs(d.x - lv.x) + Math.abs(d.y - lv.y)) / 1000 + 2 * 2.8 + 2;
function lvPanel(L) {
  const S = L.sys.smart.devices, lv = S.find(d => d.k === 'lv') || { x: 4175, y: 8600, room: 'boiler' };
  const runs = [];
  for (const k of ['cam', 'ap', 'door', 'mon', 'lan']) S.filter(d => d.k === k).forEach((d, i) => runs.push({
    k, id: LVP.pref[k] + (i + 1), d, len: Math.ceil(lvRun(d, lv) * 10) / 10, poe: LVP.poe[k], room: d.room, note: d.note,
    where: k === 'cam' ? LVP.corner[d.face] || 'снаружи' : k === 'door' ? 'у входной двери' : LVP.rooms[d.room] || d.room }));
  // порты: патч-панель — по порядку; камеры — в регистратор, остальные — в коммутатор, PoE-порты сначала
  let nv = 0, sw = 0;
  runs.forEach((r, i) => {
    r.pp = i + 1;
    if (r.k === 'cam' && nv < LVP.nvrPoe) r.to = { dev: 'NVR', port: ++nv };
    else if (sw < LVP.swPoe + 1) r.to = { dev: 'SW', port: ++sw };
    else r.to = null;
  });
  const cams = runs.filter(r => r.k === 'cam');
  const poeNvr = cams.reduce((s, r) => s + r.poe, 0), poeSw = runs.filter(r => r.to && r.to.dev === 'SW').reduce((s, r) => s + r.poe, 0);
  const swUsed = sw + 1;   // + выход на роутер
  const load = Math.round((poeNvr + poeSw) / 0.85 + Object.values(LVP.load).reduce((s, v) => s + v, 0));
  const upsMin = Math.round(LVP.ups.wh / load * 60 / 5) * 5;
  const recDays = Math.round(LVP.rec.tb * 1e6 / (cams.length * LVP.rec.mbps / 8 * 86400) );
  const utp = runs.reduce((s, r) => s + r.len, 0);
  const cords = runs.filter(r => r.to).length + 4;   // + коммутатор, регистратор, контроллер и терминал — в роутер
  const bom = [['lvCab', 1, '6U, глубина 350 мм: патч-панель, две полки, блок розеток'], ['lvPatch', 1, `занято ${runs.length} портов из ${LVP.ppPorts}`],
    ['lvSwitch', 1, `${swUsed} портов из 9; PoE ${poeSw} Вт из ${LVP.swBudget}`], ['lvRouter', 1, 'Wi-Fi в нём выключить — сеть раздают точки доступа'],
    ['nvr', cams.length ? 1 : 0, `${cams.length} камеры, PoE ${poeNvr} Вт из ${LVP.nvrBudget}`], ['nvrHdd', cams.length ? 1 : 0, `≈ ${recDays} суток круглосуточной записи, по движению — дольше`],
    ['ups', 1, `нагрузка ≈ ${load} Вт — без сети ≈ ${upsMin} мин`], ['pdu', 1, ''], ['lvSmall', 1, `${cords} патч-кордов, 2 полки, розетка, кабельный ввод, удлинитель USB, бирки`]].filter(q => q[1] > 0);
  const ups = { load, min: upsMin };
  // питание шкафа — своя линия электрощита на резервной шине
  const g = L.sys.elec.groups.find(q => q.key === 'lv'), pm = g ? g.prot.match(/(дифавтомат|автомат)\s+([BCD]\d+)/) : null;
  const feed = g ? { W: 'W' + g.n, n: g.n, cable: g.cable, dev: (pm && pm[1] === 'дифавтомат' ? 'QFD' : 'QF') + g.n, rating: pm ? pm[2] : '', res: !!g.res } : { W: 'W?', n: 0, cable: '3×1,5', dev: '', rating: '', res: false };
  return { lv, runs, cams: cams.length, poeNvr, poeSw, swUsed, load, ups, recDays, utp, cords, bom, feed };
}
/* ---------- Защита от протечек: контроллер на батарейках у ввода воды и кран 3/4" с приводом ----------
   Датчик намок — кран закрывается сам, без света, интернета и контроллера умного дома. У контроллера 5 входов: датчики одной
   зоны — цепочкой; последний в цепочке — «Эксперт» с контролем обрыва, перед ним — проходные «Классика». В комплекте —
   2 датчика «Эксперт» с проводом 2 и 4 м; покупные: «Эксперт» — провод 6 м, «Классика» — 4 м, длиннее — под заказ. */
const LKP = {
  kit: [2, 4], incl: { E: 6, C: 4 }, up: 1.5, gap: 0.5,
  inputs: [['котельная: у ввода воды', ['у ввода']], ['котельная: стиральная и водонагреватель', ['у стиральной', 'под водонагревателем']],
    ['котельная: коллектор тёплого пола', ['под коллектором']], ['кухня', ['под мойкой', 'под посудомойкой']], ['санузлы', ['у душа', 'у ванны', 'коллектор санузлов']]]
};
function leakPlan(L) {
  const D = L.sys.smart.devices, v = D.find(d => d.k === 'valve') || { x: 0, y: 0 };
  const half = x => Math.ceil(x * 2) / 2;
  const used = new Set(), inputs = [];
  for (const [name, keys] of LKP.inputs) {
    const items = [];
    let from = v;
    keys.forEach((k, i) => {
      const d = D.find(q => q.k === 'leak' && !used.has(q) && q.note.includes(k));
      if (!d) return;
      used.add(d);
      // провод: от контроллера — с подъёмом на стену и запасом, от соседнего датчика — с запасом
      const len = half((Math.abs(d.x - from.x) + Math.abs(d.y - from.y)) / 1000 + (from === v ? LKP.up : LKP.gap));
      items.push({ d, len, type: 'C', kit: false });
      from = d;
    });
    if (items.length) { items[items.length - 1].type = 'E'; inputs.push({ n: inputs.length + 1, name, items }); }
  }
  // датчики, которых нет в списке входов, — каждый на свой вход, если входы остались
  for (const d of D.filter(q => q.k === 'leak' && !used.has(q))) inputs.push({ n: inputs.length + 1, name: d.note, items: [{ d, len: half((Math.abs(d.x - v.x) + Math.abs(d.y - v.y)) / 1000 + LKP.up), type: 'E', kit: false }] });
  // датчики из комплекта — туда, где хватает их провода и нужен самый короткий
  const ends = inputs.map(q => q.items[q.items.length - 1]).sort((a, b) => a.len - b.len);
  const kit = LKP.kit.slice();
  for (const it of ends) { const j = kit.findIndex(m => m >= it.len); if (j >= 0) { it.kit = true; it.incl = kit[j]; kit.splice(j, 1); } }
  const sensors = inputs.flatMap(q => q.items);
  for (const it of sensors) { if (!it.kit) it.incl = LKP.incl[it.type]; it.extra = Math.max(0, Math.ceil(it.len - it.incl)); }
  const buy = { E: sensors.filter(s => s.type === 'E' && !s.kit).length, C: sensors.filter(s => s.type === 'C').length, extraM: sensors.reduce((s, it) => s + it.extra, 0) };
  return { valve: v, inputs, sensors, buy, over: inputs.length > 5 };
}
// ==LV END==

// ==OD START==
/* ---------- Окна и двери: ведомость для заказа ----------
   Проёмы — из кладки. Окно ПВХ 70 мм ставят в проём без четверти, на подставочный профиль 30 мм, с зазорами по ГОСТ 30971-2012
   (для белого ПВХ до 2 м — 20–60 мм; берём 20 мм по бокам и сверху и 20 мм под подставочным профилем). Рама — в средней трети
   однослойной стены, ближе к улице: отступ от наружной грани — треть толщины. В каждом окне одна открывающаяся створка,
   остальные глухие: дом одноэтажный, глухие створки моют снаружи, а за фурнитуру лишних створок не платим. */
const ODP = {
  gap: 20, gapTop: 20, sub: 30, gapBot: 20, frame: 70, plaster: 15, facade: 20, sillIn: 20, sillOver: 50, dripIn: 25, dripOver: 40,
  fixEdge: 180, fixStep: 700, one: 1100, two: 1900, std: [150, 200, 250, 300, 350, 400, 450, 500, 600],
  // межкомнатные: полотно под проём (с коробкой 25–40 мм на сторону) и высота полотна 2000
  leaf: [[700, 600], [800, 700], [900, 800], [1000, 900]]
};
const odRoomAt = (L, x, y) => (L.rooms.find(r => { const p = r.poly; let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; }) || null);
// M — порядовка (msPlan): если есть, высоты проёмов берутся из кладки, иначе — из модели (в ней окна уже стоят по рядам)
function odPlan(L, M = null) {
  const T = L.T, off = Math.round(T / 3 / 10) * 10, inner = T - off - ODP.frame;
  const up = (v, step) => Math.ceil(v / step - 1e-9) * step;
  const stdUp = v => ODP.std.find(s => s >= v) || up(v, 50);
  const mo = M ? Object.fromEntries(M.runs.flatMap(r => r.ops.map(o => [o.id, o]))) : {};
  const ops = [];
  for (const w of L.walls) for (const o0 of w.openings) {
    const m = mo[o0.id], o = m ? { ...o0, sill: o0.kind === 'win' ? m.zLo : o0.sill, top: m.zHi } : o0;
    const c = (o.a + o.b) / 2, d = (w.dir === 'x' ? w.y1 - w.y0 : w.x1 - w.x0) / 2 + 120;
    const mid = w.dir === 'x' ? [c, (w.y0 + w.y1) / 2] : [(w.x0 + w.x1) / 2, c];
    const side = s => (w.dir === 'x' ? odRoomAt(L, mid[0], mid[1] + s * d) : odRoomAt(L, mid[0] + s * d, mid[1]));
    const rs = [side(-1), side(1)].filter(Boolean);
    ops.push({ o, w, rooms: rs, room: rs[0] || null, at: mid });
  }
  // ---- окна ----
  const wins = ops.filter(q => q.o.kind === 'win').map(q => {
    const { o, w } = q, ow = Math.round(o.b - o.a), oh = o.top - o.sill;
    const fw = ow - 2 * ODP.gap, fh = oh - ODP.gapTop - ODP.sub - ODP.gapBot;
    const n = fw <= ODP.one ? 1 : fw <= ODP.two ? 2 : 3;
    const parts = Array.from({ length: n }, (_, i) => ({ w: Math.round(fw / n), t: n === 3 ? (i === 1 ? 'ПО' : 'Г') : i === 0 ? 'ПО' : 'Г' }));
    const wet = q.room && ['bath1', 'bath2'].includes(q.room.id);
    const sill = { d: stdUp(inner + ODP.sillIn + ODP.plaster + ODP.sillOver), l: ow + 2 * 50 };
    const drip = { d: up(off + ODP.facade + ODP.dripOver + ODP.dripIn, 10), l: ow + 40 };
    const fix = side => Math.max(2, Math.ceil((side - 2 * ODP.fixEdge) / ODP.fixStep) + 1);
    return { id: o.id, wall: w.id, room: q.room, op: { w: ow, h: oh, sill: o.sill, top: o.top }, frame: { w: fw, h: fh }, parts, wet,
      glass: wet ? 'двухкамерный 40 мм, энергосберегающий, внутреннее стекло матовое' : 'двухкамерный 40 мм, энергосберегающий',
      sill, drip, slopeIn: { d: inner, l: 2 * oh + ow }, slopeOut: { d: off, l: 2 * oh + ow },
      fix: 2 * fix(fh) + 2 * fix(fw), seam: 2 * (fw + fh + ODP.sub) / 1000, area: fw * (fh + ODP.sub) / 1e6, opA: ow * oh / 1e6 };
  });
  // одинаковые окна — один тип
  const key = q => [q.op.w, q.op.h, q.op.sill, q.parts.map(p => p.t).join('+'), q.wet].join('|');
  const types = [];
  for (const q of wins) { const k = key(q); let t = types.find(x => x.key === k); if (!t) { t = { key: k, n: 0, ids: [], ...q }; types.push(t); } t.n++; t.ids.push(q.id); q.type = t; }
  types.sort((a, b) => b.op.w * b.op.h - a.op.w * a.op.h);
  types.forEach((t, i) => { t.mark = 'О-' + (i + 1); });
  // ---- двери ----
  const doors = ops.filter(q => q.o.kind === 'door').map(q => {
    const { o, w } = q, ow = Math.round(o.b - o.a);
    if (w.outer) return { id: o.id, outer: true, wall: w.id, room: q.room, rooms: q.rooms, op: { w: ow, h: o.top }, block: { w: ow - 40, h: o.top - 30 }, std: { w: Math.floor((ow - 40) / 10) * 10 >= 980 ? 980 : 960, h: 2050 } };
    const lf = (ODP.leaf.find(([op]) => op >= ow - 5) || ODP.leaf[ODP.leaf.length - 1])[1];
    const names = q.rooms.map(r => r.id);
    const wet = names.some(id => ['bath1', 'bath2', 'boiler'].includes(id));
    return { id: o.id === 'проём' ? 'Д-8' : o.id, outer: false, wall: w.id, room: q.room, rooms: q.rooms, op: { w: ow, h: o.top }, leaf: { w: lf, h: 2000 }, wet,
      cut: wet || (names.some(id => /^room/.test(id)) && names.includes('hall')) };
  });
  const dtypes = [];
  for (const q of doors.filter(d => !d.outer)) { const k = [q.op.w, q.leaf.w, q.wet].join('|'); let t = dtypes.find(x => x.key === k); if (!t) { t = { key: k, n: 0, ids: [], ...q }; dtypes.push(t); } t.n++; t.ids.push(q.id); q.type = t; }
  dtypes.forEach((t, i) => { t.mark = 'ДВ-' + (i + 1); });
  const entry = doors.find(d => d.outer);
  const pass = ops.filter(q => q.o.kind === 'pass').map(q => ({ id: q.o.id, op: { w: Math.round(q.o.b - q.o.a), h: q.o.top }, rooms: q.rooms }));
  const sum = a => a.reduce((s, v) => s + v, 0);
  return { T, off, inner, wins, types, doors, dtypes, entry, pass,
    tot: { n: wins.length, sashO: sum(wins.map(q => q.parts.filter(p => p.t !== 'Г').length)), sashG: sum(wins.map(q => q.parts.filter(p => p.t === 'Г').length)),
      area: sum(wins.map(q => q.area)), opA: sum(wins.map(q => q.opA)), seam: sum(wins.map(q => q.seam)), fix: sum(wins.map(q => q.fix)),
      sill: sum(wins.map(q => q.sill.l)) / 1000, drip: sum(wins.map(q => q.drip.l)) / 1000 } };
}
// ==OD END==

// ==WZ START==
/* ---------- Санузлы и кухня: развёртки стен с выводами и раскладка плитки ----------
   Стены — как их видно изнутри, по часовой стрелке: северная, восточная, южная, западная; u — от левого угла, v — от чистого пола.
   Вода выходит из пола у стены и поднимается в штробе к выводу на стандартной высоте; если труба из пола дальше 60 мм от стены —
   это выход из пола внутри шкафа. Канализация — из пола. Плитка в санузлах — до 2,4 м, 300 × 600 горизонтально, пол — 600 × 600;
   за ванной ниже борта плитку не кладут: ванну ставят до плитки, плитка нависает над бортом. Фартук кухни — от столешницы до шкафов. */
const WZP = {
  h: Math.round(H_FULL * 1000), tileH: 2400, wt: [600, 300], ft: [600, 600], reserve: 1.05, apron: [900, 1450], box: { w: 1.44, f: 1.44 },
  water: { 'Раковина': 550, 'Ванна': 800, 'Душ': 1100, 'Унитаз': 200, 'Мойка': 550 }, wsp: 150, wallGap: 60,
  fix: { tub: [0, 600, 'ванна'], toilet: [0, 400, 'унитаз'], vanity: [0, 850, 'тумба с раковиной'], shower: [0, 2000, 'душ: поддон и стекло'],
    towel: [200, 1000, 'полотенцесушитель'], dw: [0, 820, 'посудомоечная 600'], sink: [0, 900, 'мойка 800'], hob: [0, 900, 'варочная, под ней духовка'],
    upper: [1450, 2150, 'верхние шкафы'], hood: [1550, 2150, 'вытяжка'], fridge: [0, 2000, 'холодильник'] },
  elec: { s: 'розетка', s2: 'двойная розетка', ws: 'розетка IP44', a: 'розетка под технику', out: 'вывод кабеля', lw: 'вывод под светильник', sw: 'выключатель', ac: 'кондиционер', th: 'термостат пола', kup: 'коробка уравнивания потенциалов' },
  rooms: [['bath1', ['N', 'E', 'S', 'W']], ['bath2', ['N', 'E', 'S', 'W']], ['kitchen', ['S', 'W']]],
  span: { kitchen: { W: [4000, 6583] } },
  mods: [600, 450, 400, 300, 150]
};
function wzPlan(L) {
  const W = WZP, od = typeof odPlan === 'function' ? odPlan(L) : null;
  const mark = id => { if (!od) return id; const w = od.wins.find(q => q.id === id); if (w) return w.type.mark; const d = od.doors.find(q => q.id === id || (id === 'проём' && q.id === 'Д-8')); return d ? (d.outer ? 'ДН-1' : d.type.mark) : id; };
  const LET = { N: 'А', E: 'Б', S: 'В', W: 'Г' }, NM = { N: 'северная', E: 'восточная', S: 'южная', W: 'западная' };
  const rooms = [];
  const elecAll = L.sys.elec.devices.concat(L.sys.smart.devices.filter(d => ['th', 'mon', 'lan'].includes(d.k)));
  for (const [rid, dirs] of W.rooms) {
    const room = L.rooms.find(r => r.id === rid); if (!room) continue;
    const xs = room.poly.map(p => p[0]), ys = room.poly.map(p => p[1]);
    const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const furn = L.furniture.filter(f => { const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2; return cx > box.x0 && cx < box.x1 && cy > box.y0 && cy < box.y1; });
    const walls = [];
    for (const dir of dirs) {
      const e = L.mark.edges.find(q => q.room === rid && q.dir === dir); if (!e) continue;
      const sp = (W.span[rid] || {})[dir] || [e.a, e.b], a = Math.max(e.a, sp[0]), b = Math.min(e.b, sp[1]);
      const fwd = dir === 'N' || dir === 'E';
      const U = t => (fwd ? t - a : b - t), len = b - a;
      const along = (p0, p1) => { const u0 = U(fwd ? p0 : p1), u1 = U(fwd ? p1 : p0); return [Math.max(0, u0), Math.min(len, u1)]; };
      const near = f => (dir === 'N' ? f.y0 - e.fixed : dir === 'S' ? e.fixed - f.y1 : dir === 'W' ? f.x0 - e.fixed : e.fixed - f.x1);
      const ext = f => (e.horiz ? [f.x0, f.x1] : [f.y0, f.y1]);
      const wl = { dir, letter: LET[dir], name: `${NM[dir]} стена`, len, ops: [], fix: [], pts: [], ex: [] };
      // проёмы
      for (const o of (e.wall ? e.wall.openings : [])) {
        if (o.b <= a || o.a >= b) continue;
        const [u0, u1] = along(o.a, o.b);
        wl.ops.push({ u0, u1, v0: o.kind === 'win' ? o.sill : 0, v1: o.top, kind: o.kind, mark: o.kind === 'pass' ? 'проём' : mark(o.id), id: o.id });
      }
      // мебель и сантехника у стены
      for (const f of furn) {
        const fx = W.fix[f.t]; if (!fx || f.t === 'base') continue;
        const d = near(f); if (d < -20 || d > 140) continue;
        const [p0, p1] = ext(f); if (p1 <= a || p0 >= b) continue;
        const [u0, u1] = along(p0, p1);
        wl.fix.push({ u0, u1, v0: fx[0], v1: fx[1], t: f.t, label: fx[2] });
        if (f.t === 'vanity') wl.fix.push({ u0, u1, v0: 1050, v1: 1850, t: 'mirror', label: 'зеркало', dash: true });
        if (f.t === 'tub') wl.ex.push({ u0, u1, v0: 0, v1: W.fix.tub[1] });
      }
      // электрика: прибор на этой стене смотрит в комнату
      const face = { N: 'S', S: 'N', E: 'W', W: 'E' }[dir];
      for (const d of elecAll) {
        if (d.room !== rid || d.face !== face || !W.elec[d.k]) continue;
        const on = e.horiz ? Math.abs(d.y - e.fixed) < 40 : Math.abs(d.x - e.fixed) < 40;
        const t = e.horiz ? d.x : d.y; if (!on || t < a - 1 || t > b + 1) continue;
        const h = d.h != null ? d.h : d.k === 'th' ? 900 : 1100;
        wl.pts.push({ u: U(t), v: h, net: 'e', k: d.k, label: (d.note ? d.note : W.elec[d.k]), what: W.elec[d.k] });
        // коробка уравнивания потенциалов — под розеткой у зеркала, у пола (ПУЭ 7.1.88)
        if (d.k === 'ws' && /^bath/.test(rid)) wl.pts.push({ u: U(t), v: 300, net: 'e', k: 'kup', label: 'коробка с шиной: провод 1×4 от шины PE щита, от неё — к ванне или поддону, сушителю, PE розетки', what: W.elec.kup });
      }
      walls.push(wl);
    }
    // вода и канализация: выход из пола — к ближайшей стене
    const nearest = (x, y) => {
      let best = null;
      for (const wl of walls) {
        const e = L.mark.edges.find(q => q.room === rid && q.dir === wl.dir);
        const d = e.horiz ? Math.abs(y - e.fixed) : Math.abs(x - e.fixed), t = e.horiz ? x : y;
        const sp = (W.span[rid] || {})[wl.dir] || [e.a, e.b], a = Math.max(e.a, sp[0]), b = Math.min(e.b, sp[1]);
        if (t < a - 1 || t > b + 1) continue;
        if (!best || d < best.d) best = { wl, d, u: wl.dir === 'N' || wl.dir === 'E' ? t - a : b - t };
      }
      return best;
    };
    for (const bd of L.mark.binds.filter(q => q.room === rid && (q.net === 'w' || q.net === 'k'))) {
      const n = nearest(bd.x, bd.y); if (!n) continue;
      const fixture = Object.keys(W.water).find(k => bd.note.startsWith(k)) || bd.note.split(' ')[0];
      if (bd.net === 'w') {
        const inWall = n.d <= W.wallGap, v = inWall ? W.water[fixture] || 550 : 0, both = /Х\+Г/.test(bd.note);
        const base = { net: 'w', fixture, inWall, off: Math.round(n.d), v };
        if (both) { n.wl.pts.push({ ...base, u: n.u - W.wsp / 2, k: 'h', label: `${fixture}: горячая` }); n.wl.pts.push({ ...base, u: n.u + W.wsp / 2, k: 'c', label: `${fixture}: холодная` }); }
        else n.wl.pts.push({ ...base, u: n.u, k: 'c', label: `${fixture}: холодная` });
      } else {
        const dm = (bd.note.match(/Ø\d+/) || ['Ø50'])[0], riser = /^Стояк/.test(bd.note);
        n.wl.pts.push({ net: 'k', u: n.u, v: 0, k: riser ? 'riser' : 'k', fixture, d: dm, off: Math.round(n.d), label: riser ? `стояк ${dm}` : `${fixture}: ${dm} из пола` });
      }
    }
    // ---- плитка стен ----
    const kitchen = rid === 'kitchen';
    const zone = kitchen ? W.apron : [0, W.tileH];
    let wallCells = 0, wallCut = 0, wallNet = 0;
    for (const wl of walls) {
      const segs = kitchen ? kitchenRun(wl) : [[0, wl.len]];
      wl.tile = { segs, cells: [], cols: [] };
      for (const [s0, s1] of segs) {
        const tw = W.wt[0], th = W.wt[1], g = wzGrid(s0, s1, tw), start = g.start;
        wl.tile.cols.push({ s0, s1, start, ends: g.end });
        for (let cu = start; cu < s1; cu += tw) {
          const u0 = Math.max(s0, cu), u1 = Math.min(s1, cu + tw); if (u1 - u0 < 1) continue;
          for (let cv = zone[0]; cv < zone[1]; cv += th) {
            const v0 = cv, v1 = Math.min(zone[1], cv + th);
            const holes = wl.ops.map(o => ({ u0: o.u0, u1: o.u1, v0: o.v0, v1: o.v1 })).concat(wl.ex);
            const inside = holes.some(hh => u0 >= hh.u0 - 1 && u1 <= hh.u1 + 1 && v0 >= hh.v0 - 1 && v1 <= hh.v1 + 1);
            if (inside) continue;
            const part = holes.some(hh => u0 < hh.u1 && u1 > hh.u0 && v0 < hh.v1 && v1 > hh.v0);
            const cut = part || u1 - u0 < tw - 1 || v1 - v0 < th - 1;
            // площадь плитки на стене — без проёмов
            let a2 = (u1 - u0) * (v1 - v0);
            for (const hh of holes) { const du = Math.min(u1, hh.u1) - Math.max(u0, hh.u0), dv = Math.min(v1, hh.v1) - Math.max(v0, hh.v0); if (du > 0 && dv > 0) a2 -= du * dv; }
            // какой кусок нужен: проём на всю высоту ячейки — режем по длине, на всю длину — по высоте
            let nu = u1 - u0, nv = v1 - v0;
            for (const hh of holes) {
              const du = Math.min(u1, hh.u1) - Math.max(u0, hh.u0), dv = Math.min(v1, hh.v1) - Math.max(v0, hh.v0);
              if (du <= 0 || dv <= 0) continue;
              if (dv >= v1 - v0 - 1) nu -= du; else if (du >= u1 - u0 - 1) nv -= dv;
            }
            wl.tile.cells.push({ u0, u1, v0, v1, cut, nu: Math.max(1, nu), nv: Math.max(1, nv) });
            wallCells++; if (cut) wallCut++; wallNet += Math.max(0, a2);
          }
        }
      }
    }
    // ---- плитка пола (санузлы) ----
    let floor = null;
    if (!kitchen) {
      const fw = W.ft[0], fl = W.ft[1], lx = box.x1 - box.x0, ly = box.y1 - box.y0;
      const sx = wzGrid(box.x0, box.x1, fw).start, sy = wzGrid(box.y0, box.y1, fl).start;
      const tub = furn.find(f => f.t === 'tub'), sh = furn.find(f => f.t === 'shower');
      const holes = [tub, sh].filter(Boolean);
      let cells = 0, cut = 0, net = 0;
      const fcells = [];
      for (let x = sx; x < box.x1; x += fw) for (let y = sy; y < box.y1; y += fl) {
        const x0 = Math.max(box.x0, x), x1 = Math.min(box.x1, x + fw), y0 = Math.max(box.y0, y), y1 = Math.min(box.y1, y + fl);
        if (x1 - x0 < 1 || y1 - y0 < 1) continue;
        if (holes.some(f => x0 >= f.x0 - 1 && x1 <= f.x1 + 1 && y0 >= f.y0 - 1 && y1 <= f.y1 + 1)) continue;
        cells++; const part = holes.some(f => x0 < f.x1 && x1 > f.x0 && y0 < f.y1 && y1 > f.y0);
        const isCut = part || x1 - x0 < fw - 1 || y1 - y0 < fl - 1;
        if (isCut) cut++;
        fcells.push({ u0: x0, u1: x1, v0: y0, v1: y1, cut: isCut });
        let a2 = (x1 - x0) * (y1 - y0); for (const f of holes) { const dx = Math.min(x1, f.x1) - Math.max(x0, f.x0), dy = Math.min(y1, f.y1) - Math.max(y0, f.y0); if (dx > 0 && dy > 0) a2 -= dx * dy; }
        net += a2;
      }
      const fneed = wzTiles(fcells, W.ft);
      floor = { cells, cut, net: net / 1e6, need: fneed, buy: Math.ceil(fneed * W.reserve), tile: W.ft, sx, sy, holes, fcells };
    }
    const wt = W.wt[0] * W.wt[1] / 1e6;
    // подрезка: из одной плитки — два куска, если помещаются по длине или по высоте; запас 5 % на бой
    const allCells = walls.flatMap(wl => wl.tile.cells);
    const need = wzTiles(allCells, W.wt);
    const buy = Math.ceil(need * W.reserve);
    rooms.push({ id: rid, name: room.name, box, walls, floor, kitchen,
      tile: { cells: wallCells, cut: wallCut, whole: wallCells - wallCut, need, net: wallNet / 1e6, buy, m2: buy * wt } });
  }
  // кухня: модули нижних шкафов по сетке; проверка розеток под столешницей
  const kit = rooms.find(r => r.id === 'kitchen');
  const checks = [];
  if (kit) for (const wl of kit.walls) {
    wl.mods = kitchenMods(wl);
    for (const p of wl.pts.filter(q => q.net === 'e' && q.v < W.apron[0])) {
      const m = wl.mods.find(q => p.u > q.u0 && p.u < q.u1);
      if (!m) continue;
      const gap = Math.min(p.u - m.u0, m.u1 - p.u);
      checks.push({ wall: wl.letter, label: p.label, u: p.u, v: p.v, mod: m.label, gap: Math.round(gap), ok: gap >= 60 && !['dw', 'hob', 'fridgeB'].includes(m.t) });
    }
  }
  return { rooms, checks, tileW: WZP.wt, tileF: WZP.ft };
  // кухня: участки фартука — над нижними шкафами (от угла до холодильника)
  function kitchenRun(wl) {
    const runs = wl.fix.filter(f => ['dw', 'sink', 'hob'].includes(f.t));
    if (wl.dir === 'S') { const fr = wl.fix.find(f => f.t === 'fridge'); return [[fr ? fr.u1 : 0, wl.len]]; }
    if (wl.dir === 'W') { const u1 = Math.max(...runs.map(f => f.u1), 0); return [[0, u1]]; }
    return [];
  }
  function kitchenMods(wl) {
    // по стене: техника на своих местах, между ними — шкафы стандартной ширины, остаток — добор у угла или у холодильника.
    // Угол 600 × 600 — угловой шкаф западной стены; на южной он показан как угол
    const seg0 = kitchenRun(wl)[0]; if (!seg0) return [];
    const seg = wl.dir === 'S' ? [seg0[0], seg0[1] - 600] : [seg0[0] + 600, seg0[1]];
    const fixed = wl.fix.filter(f => ['dw', 'sink', 'hob'].includes(f.t)).sort((p, q) => p.u0 - q.u0);
    const out = [];
    let u = seg[0];
    const fill = (u0, u1, fillerAt) => {
      let left = u1 - u0; const ms = [];
      while (left >= 150 - 1) { const w = WZP.mods.find(m => m <= left + 1); if (!w) break; ms.push(w); left -= w; }
      const filler = Math.round(left);
      let x0 = u0;
      if (fillerAt === 'start' && filler > 0) { out.push({ u0: x0, u1: x0 + filler, t: 'filler', label: `добор ${filler}` }); x0 += filler; }
      for (const w of ms) { out.push({ u0: x0, u1: x0 + w, t: 'mod', label: `шкаф ${w}` }); x0 += w; }
      if (fillerAt !== 'start' && filler > 0) out.push({ u0: x0, u1: x0 + filler, t: 'filler', label: `добор ${filler}` });
    };
    for (const f of fixed) {
      if (f.u0 > u + 1) fill(u, f.u0, u === seg[0] ? 'start' : 'end');
      out.push({ u0: f.u0, u1: f.u1, t: f.t, label: f.label });
      u = f.u1;
    }
    if (seg[1] > u + 1) fill(u, seg[1], 'end');
    if (wl.dir === 'S') out.push({ u0: seg[1], u1: seg0[1], t: 'cornerS', label: 'угол — шкаф стены Г' });
    else out.unshift({ u0: seg0[0], u1: seg[0], t: 'corner', label: 'угловой шкаф' });
    return out;
  }
}
// сетка плитки на отрезке: целая плитка или шов по центру — где крайние куски больше; start — первая линия сетки не правее s0
function wzGrid(s0, s1, tw) {
  const m = (s0 + s1) / 2;
  const piece = g => { const r = (((g - s0) % tw) + tw) % tw; return r < 1 ? tw : r; };
  const pA = piece(m - tw / 2), pB = piece(m), g = pA >= pB ? m - tw / 2 : m;
  return { start: g - Math.ceil((g - s0) / tw - 1e-9) * tw, end: Math.min(Math.max(pA, pB), s1 - s0) };
}
// сколько плиток уйдёт: целые — по одной; подрезанные по одной стороне — укладываем по два в плитку, если помещаются с пропилом 3 мм
function wzTiles(cells, [tw, th]) {
  let n = 0;
  const byW = [], byH = [];
  for (const c of cells) {
    const w = c.nu || c.u1 - c.u0, h = c.nv || c.v1 - c.v0;
    if (!c.cut) { n++; continue; }
    if (h >= th - 1) byW.push(w); else if (w >= tw - 1) byH.push(h); else n++;
  }
  const pack = (arr, cap) => { const bins = []; for (const x of arr.sort((a, b) => b - a)) { const i = bins.findIndex(r => r >= x + 3); if (i >= 0) bins[i] -= x + 3; else bins.push(cap - x); } return bins.length; };
  return n + pack(byW, tw) + pack(byH, th);
}
// ==WZ END==

// ==ST START==
/* ---------- Печь-камин и дымоход: разрез по трубе, проход через свод и кровлю, ведомость ----------
   Печь — стальная ~8 кВт у северной стены кухни-гостиной; дымоход — сэндвич 150/250 вертикально через свод и кровлю.
   По СП 7.13130.2013 (разд. 5, прил. Б): от колосника до устья — не меньше 5 м; над кровлей — по расстоянию от конька:
   до 1,5 м — на 0,5 м выше конька, 1,5–3 м — не ниже конька, дальше — не ниже линии под 10° от конька. 130 мм в свету до
   стропил — норма СП для кирпичных и бетонных труб; для заводского сэндвича разделку и отступки задаёт его изготовитель,
   130 мм здесь — предварительный размер до выбора модели. Кровля — профнастил, негорючая: искроуловитель
   на зонте — по желанию, с сеткой не крупнее 5 × 5 мм; пол из горючих материалов перед топкой — металлический лист 700 × 500; от дверки топки до
   противоположной стены — не меньше 1250 мм. Расстояния от самой печи до стен — по её паспорту. */
const STD = { tOut: 15, tGas: 150, gPerKw: 0.9, need: 12 };
const STP = { gap: 130, sheet: [700, 500], door: 1250, start: 250, cap: 300, brace: 1500, bracket: 2000, wool: 50, plaster: 15 };
function stPlan(L, cover = 'prof') {
  const N = v => Math.round(v).toLocaleString('ru-RU');
  const Hs = L.sys.heat.stove, f = Hs.f, ch = Hs.chim, rf = L.sys.roof, R = ROOF, cov = COVERS.prof;
  const pen = rf.pens.find(p => p.id === 'chim');
  const k = L.rooms.find(r => r.id === 'kitchen'), kx0 = Math.min(...k.poly.map(p => p[0])), ky0 = Math.min(...k.poly.map(p => p[1]));
  const rOut = ch.out / 2, rIn = ch.d / 2, y = ch.y, x = ch.x;
  // высоты по оси трубы
  const z = { outlet: STOVE.h, fin: rf.zIn(y), rb: rf.zb(y), rt: rf.zt(y), roof: rf.zr(y, cov), top: pen.top, grate: R.grate,
    ridge: rf.z.ridge.prof, line10: rf.z.ridge.prof - pen.dr * Math.tan(10 * Math.PI / 180) };
  // нужная высота по коньку: как в расчёте кровли
  z.byRidge = pen.dr <= 1500 ? z.ridge + 500 : pen.dr <= 3000 ? z.ridge : z.line10;
  // стропила рядом с трубой: какое пересекает, между какими ставить ригели
  const xs = rf.rafters.filter(q => q.x > -1).map(q => q.x).sort((a, b) => a - b);
  const hit = xs.filter(q => Math.abs(q - x) < R.raft.b / 2 + rOut + STP.gap);
  const left = Math.max(...xs.filter(q => q < x - rOut - STP.gap - R.raft.b / 2)), right = Math.min(...xs.filter(q => q > x + rOut + STP.gap + R.raft.b / 2));
  const hdr = { y0: y - rOut - STP.gap, y1: y + rOut + STP.gap, x0: left + R.raft.b / 2, x1: right - R.raft.b / 2, b: R.raft.b, h: R.raft.h };
  // проём в стропилах в свету и зазоры от трубы до дерева
  const gaps = { y: STP.gap, xL: x - rOut - hdr.x0, xR: hdr.x1 - (x + rOut) };
  // разделка в своде: короб из негорючих листов с базальтовой ватой — на 130 мм вокруг трубы
  const box = { a: ch.out + 2 * STP.gap };
  // длины и элементы дымохода: старт на печи, трубы по 1 м и 0,5 м, зонт с искроуловителем
  const need = z.top - z.outlet - STP.start - STP.cap;
  let n1 = Math.floor(need / 1000), rest = need - n1 * 1000, n05 = 0;
  if (rest > 1) { if (rest <= 500) n05 = 1; else n1 += 1; }
  // нужная высота — по правилам; верх трубы в расчёте кровли уже подогнан под целые элементы
  z.min = Math.max(z.grate + 5000, z.byRidge);
  const len = (z.top - z.outlet) / 1000, over = z.top - z.roof;
  // внутри дома труба идёт у северной стены: кронштейн к стене через ~2 м
  const inside = z.fin - z.outlet, brackets = Math.max(1, Math.ceil(inside / STP.bracket));
  const toWall = { n: f.y0 - ky0, w: f.x0 - kx0, pipe: y - rOut - ky0 - STP.plaster };
  // топка: дверка на южной стороне печи; что напротив
  const front = { y: f.y1, free: Math.min(...L.furniture.filter(q => q.t !== 'stove' && q.x1 > f.x0 && q.x0 < f.x1 && q.y0 >= f.y1).map(q => q.y0), Math.max(...k.poly.map(p => p[1]))) - f.y1 };
  const kitchenFloor = k.floor, combustibleFloor = ['wood', 'closet'].includes(kitchenFloor);
  const air = Hs.air, airLen = (Math.hypot(air.pts[1][0] - air.pts[0][0], air.pts[1][1] - air.pts[0][1]) + L.T) / 1000;
  const combustibleRoof = false;                       // профнастил — негорючая кровля
  // воздуховод: сквозь стену и к патрубку печи, с запасом на подключение — по 0,5 м
  const airBuy = Math.ceil((airLen + 0.3) * 2) / 2;
  const items = [
    ['Старт-сэндвич 150/250 — переход с трубы печи на сэндвич', 1, 'шт', 'chimKit'],
    ['Труба-сэндвич 150/250, 1 м', n1, 'шт', 'chimSand'],
    ...(n05 ? [['Труба-сэндвич 150/250, 0,5 м', n05, 'шт', 'chimSand']] : []),
    ['Тройник с ревизией внизу — чистить сажу', 1, 'шт', 'chimKit'],
    ['Хомут обжимной на каждый стык', n1 + n05 + 2, 'шт', 'chimKit'],
    ['Кронштейн к стене', brackets, 'шт', 'chimKit'],
    [`Разделка в своде: короб ${box.a} × ${box.a} из негорючих листов с базальтовой ватой`, 1, 'компл', 'chimKit'],
    ['Мастер-флеш — проход через кровлю под уклон 22°', 1, 'шт', 'chimPass'],
    ...(over > STP.brace ? [['Растяжка: хомут и три троса с талрепами', 1, 'компл', 'chimKit']] : []),
    [combustibleRoof ? 'Зонт с искроуловителем — сетка не крупнее 5 × 5 мм' : 'Зонт', 1, 'шт', 'chimKit'],
    [`Воздуховод Ø${air.d} с улицы к печи, решётка с сеткой и заслонка`, airBuy, 'м', 'stoveAir']
  ];
  // тяга (ГОСТ Р ЕН 13384-1, упрощённо): Δp = g·H·(ρвозд − ρгаз) − потери в трубе. Худший случай — тёплая улица +15 °C и газ
  // в утеплённой трубе в среднем 150 °C; расход газа печи ~0,9 г/с на кВт (на дровах с избытком воздуха), λ = 0,03, ζ = 2,5
  // (колено и зонт). Печам по ГОСТ Р ЕН 13240 и паспортам нужно 10–12 Па — берём 12
  const draft = (() => {
    const H = (z.top - z.outlet) / 1000, ra = 353 / (273 + STD.tOut), rg = 353 / (273 + STD.tGas), d = ch.d / 1000;
    const v = STOVE.kw * STD.gPerKw / 1000 / rg / (Math.PI * d * d / 4), dyn = rg * v * v / 2;
    const p = 9.81 * H * (ra - rg) - (0.03 * H / d + 2.5) * dyn;
    return { H, p, v, need: STD.need, ok: p >= STD.need };
  })();
  const checks = [
    { ok: draft.ok, t: `тяга ~${N(draft.p)} Па в тёплую погоду (+${STD.tOut} °C) при ${N(draft.H * 1000)} мм трубы от патрубка — печи нужно ${STD.need} Па` },
    { ok: z.top - z.grate >= 5000 - 0.5, t: `от колосника до устья — ${N(z.top - z.grate)} мм, нужно не меньше 5 000` },
    { ok: z.top >= z.byRidge - 0.5, t: `${pen.rule}: ${pen.dr > 3000 ? 'линия 10°' : 'нужно'} на высоте ${N(z.byRidge)} мм, верх трубы — ${N(z.top)}` },
    { ok: gaps.xL >= STP.gap - 0.5 && gaps.xR >= STP.gap - 0.5 && gaps.y >= STP.gap - 0.5, t: `до дерева заложено ${STP.gap} мм в свету — предварительно, окончательно по инструкции дымохода: до ригелей ${N(gaps.y)}, до стропил ${N(Math.min(gaps.xL, gaps.xR))} и ${N(Math.max(gaps.xL, gaps.xR))} мм${pen.trim ? '; стропило над печью вырезают, концы — на два ригеля' : ''}` },
    { ok: true, t: combustibleRoof ? 'кровля горючая — на зонте искроуловитель с сеткой 5 × 5 мм' : 'кровля из профнастила — искроуловитель по желанию' },
    { ok: !combustibleFloor, t: combustibleFloor ? 'пол горючий — перед дверкой лист 700 × 500 по негорючему картону' : 'пол у печи — керамогранит по стяжке: негорючий, лист перед дверкой не нужен' },
    { ok: front.free >= STP.door, t: `перед дверкой свободно ${N(front.free)} мм, нужно не меньше ${N(STP.door)}` },
    { ok: over <= STP.brace, warn: true, t: `над кровлей ${N(over)} мм${over > STP.brace ? ' — выше 1,5 м: растяжки или жёсткий кронштейн' : ''}` }
  ];
  return { f, ch, x, y, rOut, rIn, z, over, top: z.top, len, n1, n05, hit, left, right, hdr, gaps, box, brackets, toWall, front, air, airLen,
    kitchenFloor, combustibleRoof, items, checks, pen, kx0, ky0, cover, airBuy, draft };
}
// ==ST END==

// ==GKL START==
/* ---------- Ненесущие перегородки — каркасные ГКЛ ----------
   Двухслойная обшивка на одинарном металлическом каркасе, как Кнауф С 112: стойки ПС 75 × 50 через 600 мм, по два листа
   12,5 мм с каждой стороны, минвата 50 мм — 125 мм, около 53 кг/м², Rw ≈ 51 дБ («Комплектные системы КНАУФ. Перегородки», табл. 9,
   13 и 16). Высота до 5,5 м при шаге 600 — у нас 2,85 м. Плитка — при двух слоях обшивки шаг 600 допустим (там же, п. 3.3).
   Перегородка ГКЛ ставится на готовую стяжку: полос под ней нет, стяжка на ЭППС разносит вес (gklFloor). Перед монтажом по оси
   каждой перегородки стяжку надрезают на треть — шов уходит под перегородку, плиты комнат работают раздельно. ПН к стяжке —
   дюбель-гвоздями 6 × 40 через ≤ 1000 мм, не меньше трёх на профиль (п. 3.2), на уплотнительной ленте; дюбели — не ближе 150 мм к
   трубам тёплого пола и воды в стяжке: места переходов берутся из трасс модели. Верх — к балкам перекрытия через пароизоляцию;
   вдоль балок — по бобышкам между ними. Перекрытие деревянное, прогиб больше 10 мм — примыкание скользящее (п. 3.5): стойки на
   15 мм короче, к верхнему ПН их не крепят. Двери — на UA 75 во всю высоту (до 75 кг на проём до 885 мм, табл. 25), над проёмом —
   перемычка из ПН. Навесное до 70 кг на метр — дюбелями для полых стен (п. 7.2); шкафы, раковины, коллекторы, сушители и стекло
   душа — на закладных из фанеры 18 мм между стойками. Стороны санузлов и котельной — ГКЛВ. */
const GKL = { t: 125, prof: 75, sheet: 12.5, sW: 1200, sL: 3000, step: 600, wool: 50, kg: 53, rw: 51,
  gapBot: 10, slide: 15, dowel: 1000, dowelMin: 3, edge: 100, keep: 150, drill: 45, console: 70, u: 0.8, uaMax: 75, jamb: 150, cut: 45,
  per: { tn25: 13, tn35: 29, tape: 1.2, fug: 1.0, arm: 1.5 },
  // стяжка на ЭППС под перегородкой — балка на упругом основании (Винклер): E полусухой М200 (в запас — верхняя граница),
  // Rbt — как у В15, γ = 1,3 — пластический момент сопротивления прямоугольника; постель — ЭППС (E ≈ 12 МПа / 0,1 м)
  // последовательно с уплотнённым песком; ЭППС ≥ 250 кПа длительно — ~0,3 от прочности
  scr: { E: 20000, Rbt: 0.75, gam: 1.3, kXps: 120, kBase: 30, xpsR: 75 },
  tileKg: 25, board: 18 };
const partWalls = L => L.walls.filter(w => !w.outer && !w.bearing && !w.vent);
const GKL_WET = ['bath1', 'bath2', 'boiler'];
// что вешают на перегородку: зона закладной от пола, мм, и масса с содержимым, кг — по типу мебели модели
// strips — полосы закладной по высоте (фанера 18 мм на всю ширину пролётов между стойками), у стекла душа — вертикальная
// полоса 100 мм во всю высоту профиля
const GKL_EMB = {
  upper: { name: 'верхние шкафы кухни — шина подвеса', strips: [[1950, 2200]], kg: 60 },
  hood: { name: 'вытяжка', strips: [[1650, 1850]], kg: 15 },
  handbasin: { name: 'рукомойник', strips: [[750, 950]], kg: 40 },
  vanity: { name: 'тумба с раковиной и зеркало', strips: [[750, 950], [1450, 1650]], kg: 60 },
  manifold: { name: 'коллектор воды', strips: [[150, 450]], kg: 15 },
  ufhbox: { name: 'шкаф коллектора тёплого пола', strips: [[250, 450], [850, 1050]], kg: 35 },
  towel: { name: 'полотенцесушитель', strips: [[900, 1100], [1500, 1700]], kg: 15 },
  shower: { name: 'стекло душа — профиль', strips: [[0, 2000]], kg: 30, edge: true }
};

// пролёт каждой перегородки: в углах и примыканиях перегородок угол достаётся той, что идёт по x, — второй пролёт обрезается
function gklSpans(L) {
  const ps = partWalls(L);
  return ps.map(w => {
    const X = w.dir === 'x';
    let s0 = X ? w.x0 : w.y0, s1 = X ? w.x1 : w.y1;
    const c = X ? (w.y0 + w.y1) / 2 : (w.x0 + w.x1) / 2, t = X ? w.y1 - w.y0 : w.x1 - w.x0;
    if (!X) for (const q of ps) {
      if (q === w || q.dir !== 'x') continue;
      const ox = Math.min(w.x1, q.x1) - Math.max(w.x0, q.x0), oy0 = Math.max(w.y0, q.y0), oy1 = Math.min(w.y1, q.y1);
      if (ox < 1 || oy1 - oy0 < 1) continue;
      if (Math.abs(oy0 - s0) < 1 || (q.y0 <= s0 + 0.5 && q.y1 > s0)) s0 = Math.max(s0, q.y1);
      if (Math.abs(oy1 - s1) < 1 || (q.y1 >= s1 - 0.5 && q.y0 < s1)) s1 = Math.min(s1, q.y0);
    }
    return { w, id: w.id, dir: w.dir, X, s0, s1, c, t, len: s1 - s0 };
  });
}
// раскладка листов одной стороны и одного слоя: листами по 1200 от начала перегородки, первый — на off уже (вразбежку со
// вторым слоем и другой стороной). Стык — только на стойке и не ближе 150 мм к стойке дверного проёма: лист у двери режут
// буквой «Г», стык над проёмом — на короткой стойке. Нет подходящей стойки — добавляется своя (extra)
function gklSheets(P, ops, studs, off) {
  const W = GKL.sW, ND = GKL.jamb, s0 = P.s0, s1 = P.s1, out = [];
  const okAt = u => !ops.some(o => Math.abs(u - o.a) < ND || Math.abs(u - o.b) < ND);
  const cand = () => studs.filter(s => s.t !== 'ua' && s.t !== 'end').map(s => s.u);
  let pos = s0, first = true;
  for (let guard = 0; s1 - pos > 1 && guard < 60; guard++) {
    const target = first && off > 0 ? s0 + off : pos + W;
    first = false;
    if (target >= s1 - 1) { out.push([pos, s1]); break; }
    const c = cand().filter(u => u > pos + 100 && u <= target + 0.5 && okAt(u));
    let j = c.length ? Math.max(...c) : null;
    if (j == null) {
      const bs = [target, ...ops.flatMap(o => [o.a - ND, o.a + ND, o.b - ND, o.b + ND])].filter(u => u > pos + 100 && u <= target + 0.5 && okAt(u));
      j = bs.length ? Math.max(...bs) : target;
      const inD = ops.some(o => j > o.a && j < o.b);
      studs.push({ u: j, t: inD ? 'short' : 'grid', extra: true });
    }
    out.push([pos, j]); pos = j;
  }
  return out;
}
// пересечение отрезка с прямоугольником: доли [t0, t1] вдоль отрезка
function segRect(a, b, r) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 2; k++) {
    const mn = k ? r.y0 : r.x0, mx = k ? r.y1 : r.x1, d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < mn || a[k] > mx) return null; continue; }
    let u = (mn - a[k]) / d, v = (mx - a[k]) / d;
    if (u > v) [u, v] = [v, u];
    lo = Math.max(lo, u); hi = Math.min(hi, v);
    if (lo > hi) return null;
  }
  return [lo, hi];
}
// комната с одной стороны перегородки в точке u вдоль неё: sg = −1 — север или запад, +1 — юг или восток
function gklRoomAt(L, P, u, sg) {
  const d = P.t / 2 + 150, p = P.X ? [u, P.c + sg * d] : [P.c + sg * d, u];
  const r = L.rooms.find(q => inPoly(q.poly, p[0], p[1]));
  return r ? r.id : null;
}

function gklPlan(L) {
  // лист — на 10 мм выше стяжки и на 15 мм ниже балок: к верхнему ПН он не крепится, как и стойки
  const rf = L.sys.roof, z0 = -FND.fin.stone, zTop = rf.z.ml, H = zTop - z0, sheetH = H - GKL.gapBot - GKL.slide, studH = H - GKL.slide;
  const spans = gklSpans(L), ufh = (((L.sys.heat || {}).ufh) || {}).loops || [];
  const wLines = ((L.utils || {}).lines || []).filter(l => l.net === 'w');
  const devs = ((L.sys.elec || {}).devices || []).filter(d => ['s', 's2', 'a', 'ws', 'sw', 'out', 'lw'].includes(d.k));
  const sdevs = ((L.sys.smart || {}).devices || []).filter(d => ['th', 'lan', 'mon'].includes(d.k));
  const fur = L.furniture || [];
  const out = [];
  for (const P of spans) {
    const w = P.w, X = P.X, s0 = P.s0, s1 = P.s1;
    const fpr = X ? { x0: s0, x1: s1, y0: w.y0, y1: w.y1 } : { x0: w.x0, x1: w.x1, y0: s0, y1: s1 };
    const ops = (w.openings || []).filter(o => o.kind !== 'win').map(o => ({ id: o.id, a: Math.max(s0, o.a), b: Math.min(s1, o.b), top: o.top, kind: o.kind })).filter(o => o.b > o.a + 1).sort((p, q) => p.a - q.a);
    const inOp = u => ops.some(o => u > o.a - 1 && u < o.b + 1);
    // ---- переходы труб под перегородкой (в стяжке): тёплый пол и вода ----
    const cross = [];
    const scan = (pts, kind, id) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], rg = segRect(a, b, fpr);
        if (!rg) continue;
        const m = (rg[0] + rg[1]) / 2, x = a[0] + (b[0] - a[0]) * m, y = a[1] + (b[1] - a[1]) * m, u = X ? x : y;
        const along = X ? Math.abs(b[1] - a[1]) < 1 : Math.abs(b[0] - a[0]) < 1;
        if (along && Math.abs((X ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2) - P.c) < P.t / 2) { cross.push({ u, kind, id, along: true, len: Math.abs((rg[1] - rg[0]) * Math.hypot(b[0] - a[0], b[1] - a[1])) }); continue; }
        if (inOp(u)) continue;
        cross.push({ u, kind, id });
      }
    };
    for (const l of ufh) if (l.trace && l.trace.points) scan(l.trace.points, 'ufh', l.id);
    for (const l of wLines) for (let n = 0; n < (l.n || 1); n++) scan(l.pts, 'w', l.id || 'вода');
    cross.sort((p, q) => p.u - q.u);
    const zones = [];
    for (const c of cross.filter(q => !q.along)) {
      const z = zones[zones.length - 1];
      if (z && c.u - GKL.keep <= z.b) { z.b = Math.max(z.b, c.u + GKL.keep); z.n++; z.kinds.add(c.kind); } else zones.push({ a: c.u - GKL.keep, b: c.u + GKL.keep, n: 1, kinds: new Set([c.kind]) });
    }
    const free = u => !zones.some(z => u > z.a && u < z.b);
    // ---- дюбели нижнего ПН: по кускам между проёмами, через ≤ 1000, не меньше трёх, вне зон у труб ----
    const pieces = [];
    { let cur = s0; for (const o of ops) { if (o.a - cur > 50) pieces.push([cur, o.a]); cur = Math.max(cur, o.b); } if (s1 - cur > 50) pieces.push([cur, s1]); }
    const dowels = [], glue = [];
    for (const [p0, p1] of pieces) {
      // короткий кусок между дверью и стеной — два дюбеля: там же UA с уголками и торцевая стойка
      const sh = p1 - p0 < 600, a = p0 + (sh ? 50 : GKL.edge), b = p1 - (sh ? 50 : GKL.edge), n = sh ? 2 : Math.max(GKL.dowelMin, Math.ceil((b - a) / GKL.dowel - 1e-9) + 1);
      for (let i = 0; i < n; i++) {
        const u0 = b > a ? a + (b - a) * i / (n - 1) : (p0 + p1) / 2;
        let u = null;
        const gapD = Math.min(120, (p1 - p0) / 3);
        for (let d = 0; d <= 450 && u == null; d += 10) for (const sg of [1, -1]) { const v = u0 + sg * d; if (v >= p0 + 40 && v <= p1 - 40 && free(v) && !dowels.some(q => Math.abs(q - v) < gapD)) { u = v; break; } }
        if (u == null) glue.push(u0); else dowels.push(u);
      }
    }
    dowels.sort((p, q) => p - q);
    // ---- стойки: у стен, через 600 от начала, у примыканий; у дверей — UA во всю высоту ----
    const studs = [{ u: s0 + 25, t: 'end' }, { u: s1 - 25, t: 'end' }];
    for (let u = s0 + GKL.step; u < s1 - 60; u += GKL.step) {
      if (ops.some(o => u > o.a - 60 && u < o.b + 60)) { if (ops.some(o => u > o.a + 20 && u < o.b - 20)) studs.push({ u, t: 'short' }); continue; }
      studs.push({ u, t: 'grid' });
    }
    for (const o of ops) studs.push({ u: o.a - 20, t: 'ua', op: o.id }, { u: o.b + 20, t: 'ua', op: o.id });
    // примыкания других перегородок к этой — стойка под крепление (если рядом нет)
    const joins = [];
    for (const Q of spans) {
      if (Q === P || Q.X === X) continue;
      const qa = Q.c;                                        // ось примыкающей вдоль этой перегородки
      if (qa < s0 || qa > s1) continue;
      const nearEnd = [Q.s0, Q.s1].some(e => Math.abs(e - (P.c - P.t / 2)) < 2 || Math.abs(e - (P.c + P.t / 2)) < 2);
      if (!nearEnd) continue;
      joins.push({ u: qa, id: Q.id });
      if (!studs.some(s => Math.abs(s.u - qa) < 100)) studs.push({ u: qa, t: 'join', of: Q.id });
    }
    studs.sort((p, q) => p.u - q.u);
    // ---- листы: по сторонам и слоям; слой 2 сдвинут на 600, сторона Б — ещё на 600 ----
    const zb = z0 + GKL.gapBot;
    const sides = [-1, 1].map(sg => {
      const rooms = new Set(), wet = [];
      for (let u = s0 + 100; u < s1; u += 300) { const r = gklRoomAt(L, P, Math.min(u, s1 - 100), sg); if (r) rooms.add(r); }
      const cols = [];
      for (const lay of [1, 2]) {
        const off = ((sg < 0 ? 0 : GKL.step) + (lay === 2 ? GKL.step : 0)) % GKL.sW;
        for (const [a, b] of gklSheets(P, ops, studs, off)) {
          const room = gklRoomAt(L, P, (a + b) / 2, sg), isWet = GKL_WET.includes(room);
          const ov = ops.map(o => ({ o, w: Math.min(b, o.b) - Math.max(a, o.a) })).filter(q => q.w > 1);
          const above = ov.length > 0 && ov.every(q => q.w >= b - a - 1);
          const kind = above ? 'above' : ov.length ? 'L' : b - a > GKL.sW - 60 ? 'full' : 'cut';
          const area = (b - a) * sheetH - sum(ov.map(q => q.w * Math.max(0, q.o.top - zb)));
          cols.push({ lay, a, b, wet: isWet, room, kind, above, frac: kind === 'full' ? 1 : area / (GKL.sW * GKL.sL), area: area / 1e6 });
        }
      }
      for (const r of rooms) if (GKL_WET.includes(r)) wet.push(r);
      const tile = [...rooms].some(r => r === 'bath1' || r === 'bath2');
      return { sg, rooms: [...rooms], wet, tile, cols };
    });
    studs.sort((p, q) => p.u - q.u);
    // ---- верх: к балкам поперёк, вдоль балок — бобышки; над котельной — обвязка стенки свода ----
    let top;
    const XWx = (L.walls.find(q => q.id === 'XW') || { x0: 0 }).x0, west = X ? s1 <= XWx + 1 : P.c < XWx;
    // балки и добавленные к ним доски под стойками (тройные балки) — к ним тоже можно крепить верх
    const jAll = [...(rf.joists || []), ...(rf.sisters || [])];
    if (west && X) {
      top = { kind: 'plate', n: Math.max(GKL.dowelMin, Math.ceil(P.len / GKL.dowel) + 1), note: 'к обвязке стенки свода: брус 100 × 150 от западной стены до несущей у кухни, снизу на отметке верха перегородки — на него и ГКЛ, и стенка над котельной' };
    } else if (X) {
      const js = jAll.filter(j => j.xc > s0 + 30 && j.xc < s1 - 30 && P.c > j.y0 && P.c < j.y1).map(j => j.xc).sort((p, q) => p - q);
      const pts = [s0, ...js, s1], gap = Math.max(...pts.slice(1).map((v, i) => v - pts[i]));
      top = { kind: 'joist', joists: js, n: js.length, gap, extra: gap > GKL.dowel ? Math.ceil(gap / GKL.dowel) - 1 : 0, note: `поперёк балок: саморез в каждую балку — ${js.length} шт., шаг до ${fmtR(gap)} мм` };
    } else {
      const j = jAll.find(q => Math.abs(q.xc - P.c) <= 22 && q.y0 < s1 && q.y1 > s0);
      if (j) top = { kind: 'under', n: Math.max(GKL.dowelMin, Math.ceil(P.len / GKL.dowel) + 1), note: `прямо под ${j.of != null ? 'тройной балкой' : 'балкой'} — саморезами через ≤ 1000 мм` };
      else {
        const nb = Math.ceil(P.len / GKL.step - 1e-9) + 1, gapJ = (() => { const xs = jAll.filter(q => q.y0 < s1 && q.y1 > s0).map(q => q.xc).sort((p, q) => p - q); const lo = xs.filter(v => v < P.c).pop(), hi = xs.find(v => v > P.c); return lo != null && hi != null ? hi - lo - ROOF.joist.b : 540; })();
        top = { kind: 'block', n: nb, gapJ, note: `вдоль балок: бобышки ${ROOF.joist.b} × ${ROOF.joist.h} между балками через ${GKL.step} мм — ${nb} шт. по ${fmtR(gapJ)} мм, до пароизоляции` };
      }
    }
    // ---- закладные: мебель и приборы у грани перегородки ----
    const emb = [];
    const faceOf = f => {
      const near = (a, b) => Math.abs(a - b) <= 40;
      if (X) { const ov = Math.min(f.x1, s1) - Math.max(f.x0, s0); if (ov < 50) return 0; return near(f.y1, w.y0) ? -1 : near(f.y0, w.y1) ? 1 : 0; }
      const ov = Math.min(f.y1, s1) - Math.max(f.y0, s0); if (ov < 50) return 0; return near(f.x1, w.x0) ? -1 : near(f.x0, w.x1) ? 1 : 0;
    };
    for (const f of fur) {
      const E = GKL_EMB[f.t === 'manifold' && f.key !== 'bath' ? 'none' : f.t];
      if (!E) continue;
      let sg = faceOf(f), a = X ? f.x0 : f.y0, b = X ? f.x1 : f.y1;
      if (E.edge) {
        // стекло душа: профиль стекла — у торца поддона на соседней стене
        const atX = X && Math.abs(f.y0 - w.y1) <= 40 && f.x1 > s0 && f.x1 < s1, atY = !X && Math.abs(f.x0 - w.x1) <= 40 && f.y1 > s0 && f.y1 < s1;
        if (atX) { sg = 1; a = f.x1 - 50; b = f.x1 + 50; } else if (atY) { sg = 1; a = f.y1 - 50; b = f.y1 + 50; } else continue;
      }
      if (!sg) continue;
      a = Math.max(s0, a); b = Math.min(s1, b);
      // закладная — на всю ширину пролётов между стойками, которые перекрывает прибор
      const st = studs.map(q => q.u), sa = Math.max(...st.filter(v => v <= a + 1), s0), sb = Math.min(...st.filter(v => v >= b - 1), s1);
      const room = gklRoomAt(L, P, (a + b) / 2, sg);
      const kgM = E.kg / Math.max(0.6, (b - a) / 1000);
      const ua = E.edge ? a : sa, ub = E.edge ? b : sb;
      emb.push({ t: f.t, name: E.name, sg, a, b, ua, ub, strips: E.strips, z0: Math.min(...E.strips.map(s => s[0])), z1: Math.max(...E.strips.map(s => s[1])), kg: E.kg, kgM, room, hid: f.hid || null });
    }
    // слитые одинаковые полосы: верхние шкафы с вытяжкой — одна полоса
    emb.sort((p, q) => p.sg - q.sg || p.ua - q.ua);
    // ---- точки электрики на перегородке: коробки для полых стен ----
    const onFace = d => {
      const u = X ? d.x : d.y, v = X ? d.y : d.x, f0 = X ? w.y0 : w.x0, f1 = X ? w.y1 : w.x1;
      if (u < s0 - 1 || u > s1 + 1) return 0;
      return Math.abs(v - f0) <= 3 ? -1 : Math.abs(v - f1) <= 3 ? 1 : 0;
    };
    const boxes = devs.concat(sdevs).map(d => ({ d, sg: onFace(d) })).filter(q => q.sg).map(({ d, sg }) => ({ u: X ? d.x : d.y, z: d.h || 0, k: d.k, sg, note: d.note || '', room: d.room }));
    // ---- нагрузка на стяжку ----
    const tileH = Math.min(WZP.tileH, sheetH);
    const tiles = sides.filter(s => s.tile).length;
    const consoleKg = Math.max(0, ...[-1, 1].map(sg => sum(emb.filter(e => e.sg === sg).map(e => e.kg)) / Math.max(1, P.len / 1000)));
    const qDry = GKL.kg * H / 1000 * 9.81 / 1000, qTile = tiles * GKL.tileKg * tileH / 1000 * 9.81 / 1000, qCons = Math.min(GKL.console, consoleKg) * 9.81 / 1000;
    const area = Math.max(0, P.len * H - sum(ops.map(o => (o.b - o.a) * Math.min(H, o.top)))) / 1e6;
    out.push({ id: P.id, w, X, dir: P.dir, s0, s1, len: P.len, c: P.c, t: P.t, H, z0, zTop, sheetH, studH, ops, cross, zones, pieces, dowels, glue, studs, joins, top, sides, emb, boxes,
      area, tiles, q: { dry: qDry, tile: qTile, cons: qCons, k: qDry + qTile + qCons, d: 1.2 * qDry + 1.3 * qTile + 1.2 * qCons },
      name: typeof msPartName === 'function' ? msPartName(L, w) : w.id });
  }
  // нумерация: с севера на юг, с запада на восток
  out.sort((p, q) => (p.X ? p.c : p.s0) - (q.X ? q.c : q.s0) || (p.X ? p.s0 : p.c) - (q.X ? q.s0 : q.c));
  out.forEach((p, i) => { p.n = i + 1; p.mark = 'П' + (i + 1); p.inst = p.t > GKL.t + 40; p.fr = p.inst ? 2 : 1; });
  // ---- ведомость: инсталляционная стена (между санузлами, со стояком) — два каркаса ПС 75 вплотную ----
  const T = { area: sum(out.map(p => p.area)), len: sum(out.map(p => p.len)) / 1000 };
  const shs = out.flatMap(p => p.sides.flatMap(s => s.cols));
  // целые листы — по листу; узкие, «Г» у дверей и над дверями — по площади (обрезки идут в дело), +5 % на подрезку
  const nSheets = wet => Math.ceil(sum(shs.filter(c => c.wet === wet).map(c => c.frac)) * 1.05);
  T.sheets = nSheets(false); T.sheetsW = nSheets(true);
  T.studs = sum(out.map(p => p.fr * p.studs.filter(s => s.t !== 'short' && s.t !== 'ua').length));
  T.extra = sum(out.map(p => p.studs.filter(s => s.extra).length));
  T.Lsheets = shs.filter(c => c.kind === 'L').length;
  T.shortL = sum(out.map(p => sum(p.studs.filter(s => s.t === 'short').map(s => { const o = p.ops.find(q => s.u > q.a && s.u < q.b); return o ? p.studH - o.top - 40 : 0; }))));
  T.studPcs = Math.ceil((T.studs + Math.ceil(T.shortL / GKL.sL)) * 1.05);
  T.ua = sum(out.map(p => p.studs.filter(s => s.t === 'ua').length));
  T.guideL = sum(out.map(p => p.fr * (2 * p.len - sum(p.ops.map(o => o.b - o.a)) + sum(p.ops.map(o => o.b - o.a + 400))))) / 1000;
  T.guidePcs = Math.ceil(T.guideL / (GKL.sL / 1000) * 1.05);
  T.wool = T.area + sum(out.filter(p => p.inst).map(p => p.area)); T.inst = out.filter(p => p.inst);
  T.tn25 = Math.ceil(T.area * GKL.per.tn25 * 1.1); T.tn35 = Math.ceil(T.area * GKL.per.tn35 * 1.1);
  T.dowelsF = sum(out.map(p => p.dowels.length)); T.glue = sum(out.map(p => p.glue.length));
  T.wallFix = sum(out.map(p => 2 * (Math.ceil(p.H / GKL.dowel) + 1)));
  T.topFix = sum(out.map(p => p.top.n + (p.top.extra || 0)));
  T.tape = sum(out.map(p => 2 * p.len + 2 * p.H)) / 1000;
  T.fug = T.area * GKL.per.fug; T.arm = T.area * GKL.per.arm;
  T.blocks = sum(out.filter(p => p.top.kind === 'block').map(p => p.top.n));
  T.blockV = sum(out.filter(p => p.top.kind === 'block').map(p => p.top.n * p.top.gapJ * ROOF.joist.b * ROOF.joist.h / 1e9));
  T.plate = out.filter(p => p.top.kind === 'plate').map(p => p.len + 2 * 150);
  T.plateV = sum(T.plate.map(l => l * 100 * 150 / 1e9));
  T.boardA = sum(out.flatMap(p => p.emb.map(e => (e.ub - e.ua) * sum(e.strips.map(s => s[1] - s[0])) / 1e6)));
  T.boxes = sum(out.map(p => p.boxes.length));
  T.cut = T.len;
  T.cross = sum(out.map(p => p.cross.filter(c => !c.along).length));
  T.along = out.filter(p => p.cross.some(c => c.along));
  return { parts: out, T, z0, zTop, H, sheetH, studH };
}

// пол под перегородками ГКЛ: стяжка — балка на упругом основании под погонной нагрузкой от самой тяжёлой перегородки
function gklFloor(L, fd, G) {
  const S = GKL.scr, h = (FND.xpsTop - Math.max(...Object.values(FND.fin))) / 1000;     // самая тонкая стяжка — под плиткой
  // под ЭППС — песок или подбетонка на песке: подбетонка разносит нагрузку шире — постель под ЭППС условно вдвое жёстче
  const kB = fd.o.base === 'prep' ? 2 * S.kBase : S.kBase;
  const E = S.E * 1e6, D = E * h ** 3 / (12 * (1 - 0.2 * 0.2)), k = 1e6 / (1 / S.kXps + 1 / kB);
  const beta = Math.pow(k / (4 * D), 0.25);
  const worst = G.parts.reduce((m, p) => (p.q.d > m.q.d ? p : m), G.parts[0]);
  // сплошная стяжка: M = q/(4β), давление q·β/2. Нарезной шов со временем трескается насквозь — плита у шва становится
  // полубесконечной балкой с грузом у края (шов в 45 мм от оси — в запас как на самом краю): M = 0,32·q/β, давление 2·q·β
  const qd = worst.q.d * 1000, Wel = h * h / 6, R = S.Rbt * S.gam;
  const M0 = qd / (4 * beta), p0 = qd * beta / 2 / 1000;
  const M = Math.exp(-Math.PI / 4) * Math.sin(Math.PI / 4) * qd / beta, sig = M / Wel / 1e6, p = 2 * qd * beta / 1000;
  return { h: h * 1000, E: S.E, k: k / 1e6, kB, beta, worst, qd: worst.q.d, qk: worst.q.k, M: M / 1000, sig, R, use: sig / R, p, pR: S.xpsR, pUse: p / S.xpsR,
    sig0: M0 / Wel / 1e6, p0, ok: sig <= R && p <= S.xpsR };
}
// звукоизоляция, масса и цена погонного метра — для сравнения вариантов
// ==GKL END==

// ==BP START==
/* ---------- Котельная: схемы подключения котла, водонагревателя и ввода воды — объёмы, баки, насос, давления ----------
   Расширительный бак отопления — по EN 12828: Vn = (Ve + Vwr) · (pe + 1) / (pe − p0). Ve — расширение воды от заполнения
   (+10 °C) до самой высокой температуры, которую допускает аварийный термостат тёплого пола (55 °C); Vwr — запас воды
   (0,5 % объёма, не меньше 3 л); pe — конечное давление, на 0,5 бар ниже клапана 3 бар; p0 — давление газа в баке:
   статика (котельная и коллектор — в одном уровне, ~0,2 бар) + запас, принято 1,0 бар, заполнять холодную систему до 1,3.
   Бак ГВС (по желанию) — тем же способом: вода +5 → +65 °C, газ — как давление редуктора (3 бар), конечное — 6 бар при
   клапане 7. Объём воды — по внутренним диаметрам: PE-Xa 16 × 2 — 12 мм, магистрали 20 × 2 — 16 мм (у PEX 20 для воды
   в смете внутренний 14,4: в запас берём больше). Плотность воды — по формуле Тиля. */
const BRM = { pexIn: 12, mainIn: 16, boilerL: 5, manL: 0.25, tFill: 10, tMax: 55, pSafe: 3, pStatic: 0.2, pPre: 1.0, inBoiler: 8,
  wrMin: 3, wrK: 0.005, tanks: [6, 8, 10, 12, 18, 24, 35], dhw: { pIn: 3, pSafe: 7, pMax: 6, tanks: [5, 8, 12, 18, 24] },
  house: 3, filter: 100, cut: 55 };
const waterRho = t => 1000 * (1 - (t + 288.9414) / (508929.2 * (t + 68.12963)) * (t - 3.9863) ** 2);
function boilerRoom(L) {
  const h = L.sys.heat, uf = h.ufh, d = h.dhw;
  const lpm = dIn => Math.PI * (dIn / 2) ** 2 / 1000;                                   // литров на метр
  const plen = pts => sum(pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])));
  const lenMain = sum(h.mains.map(m => plen(m.pts))) / 1000;
  const vPipe = uf.len / 1000 * lpm(BRM.pexIn), vMain = lenMain * lpm(BRM.mainIn), vMan = uf.loops.length * BRM.manL;
  const vSys = vPipe + vMain + BRM.boilerL + vMan;
  const e = waterRho(BRM.tFill) / waterRho(BRM.tMax) - 1, ve = vSys * e, vwr = Math.max(BRM.wrMin, BRM.wrK * vSys);
  const pe = BRM.pSafe - 0.5, p0 = BRM.pPre;
  const vn = (ve + vwr) * (pe + 1) / (pe - p0);
  const tankH = BRM.tanks.find(v => v >= vn) || BRM.tanks[BRM.tanks.length - 1];
  // заполнение холодной системы: чтобы в баке остался запас воды vwr, — pa = (p0 + 1)·Vn/(Vn − Vwr) − 1 (EN 12828), вверх до 0,1 бар.
  // Ред. 84: было 1,3 бар — тогда в баке 10 л запас ~1,3 л, а не 3; горячее давление при заполнении pFill — по закону Бойля
  const pFill = Math.ceil(((p0 + 1) * tankH / (tankH - vwr) - 1) * 10 - 1e-6) / 10;
  const gasAt = V => V * (p0 + 1) / (pFill + 1);                                         // газ в холодном баке после заполнения, л
  const pHot = V => V * (p0 + 1) / Math.max(0.1, gasAt(V) - ve) - 1;
  // встроенный в котёл бак inBoiler л: до скольки заполнять, чтобы в горячей было не больше pe (на 0,5 ниже клапана), и какой тогда запас воды
  const vIn = BRM.inBoiler, pInFill = Math.floor((vIn * (p0 + 1) / (vIn * (p0 + 1) / (pe + 1) + ve) - 1) * 10 + 1e-6) / 10;
  const rIn = vIn - vIn * (p0 + 1) / (pInFill + 1), pInHot = vIn * (p0 + 1) / (vIn * (p0 + 1) / (pInFill + 1) - ve) - 1;
  // ГВС
  const D = BRM.dhw, eD = waterRho(DHW.tCold) / waterRho(DHW.tStore) - 1, veD = d.litres * eD;
  const vnD = veD * (D.pMax + 1) / (D.pMax - D.pIn), tankD = D.tanks.find(v => v >= vnD) || D.tanks[D.tanks.length - 1];
  // насос: расход по петлям при ΔT 5 °C, напор — самая тяжёлая петля + коллектор + котёл
  const Q = uf.hyd.Q, H = uf.hyd.head;
  return { lenPipe: uf.len / 1000, lenMain, vPipe, vMain, vMan, vBoiler: BRM.boilerL, vSys, e, ve, vwr, pe, p0, vn, tankH, pT: pHot(tankH),
    pFill, rT: tankH - gasAt(tankH), vIn, rIn, pInFill, pInHot,
    eD, veD, vnD, tankD, dhwIn: D.pIn, dhwMax: D.pMax, dhwSafe: D.pSafe,
    Q, Qm3: Q * 60 / 1000, H, Hm: H / 9.81, crit: uf.hyd.crit, dpMax: uf.hyd.dpMax, dpMan: uf.hyd.man, dpBoiler: uf.hyd.boiler,
    ekKW: h.ekKW, loops: uf.loops.length, dhw: d, pSafe: BRM.pSafe, tMax: BRM.tMax, house: BRM.house };
}
/* ---------- ред. 89: обвязка котельной в объёме — одна модель для 3D, карточек и проверок ----------
   Каждая труба — ломаная [x, y, z] в мм (x — на восток, y — на юг, z — от чистого пола) с началом a и концом b:
   floor — уходит в пол (дальше — в стяжке, по схеме сетей), eq — в оборудование (ящик eqs[id]), tee — врезка в другую трубу,
   join — стык конец в конец, item — в арматуру, in — шланг внутрь стояка. Арматура items — на своей трубе on, pos — позиция
   в таблице листа «Котельная». ghost — «по желанию» (бак ГВС, термосмеситель, водоподготовка): в 3D полупрозрачные.
   Высоты: ввод воды по западной стене — 1,10 м; подача котла — 1,88 м, обратка — 2,00 м (как на чертеже вентблока);
   гребёнки воды — 0,46 (холодная) и 0,66 м (горячая); гребёнки тёплого пола в шкафу — 0,88 (подача) и 0,68 м (обратка). */
function boilerPipes(L) {
  const fur = t => L.furniture.find(f => f.t === t), h = L.sys.heat, uf = h.ufh, um = uf.man, U = L.utils;
  const ek = fur('ek'), wh = fur('heater'), wm = fur('washer'), hb = fur('handbasin'), mfI = U.wMans && U.wMans.boiler, wi = U.water, rl = U.relief;
  const br = L.rooms.find(r => r.id === 'boiler');
  if (!ek || !wh || !wm || !hb || !mfI || !wi || !um || !rl || !br) return null;
  const mf = mfI.f, mb = waterPlan(L).mans.find(m => m.id === 'boiler');
  const bx = { x0: Math.min(...br.poly.map(p => p[0])), x1: Math.max(...br.poly.map(p => p[0])), y0: Math.min(...br.poly.map(p => p[1])), y1: Math.max(...br.poly.map(p => p[1])) };
  const cx = f => (f.x0 + f.x1) / 2, cy = f => (f.y0 + f.y1) / 2;
  const pipes = [], items = [], eqs = {};
  const P = (id, net, d, pts, name, a, b, o) => pipes.push(Object.assign({ id, net, d, pts, name, a, b }, o || {}));
  const I = (id, kind, at, ax, on, o) => items.push(Object.assign({ id, kind, at, ax, on, pos: /^\d\.\d+$/.test(id) ? id : null }, o || {}));
  const E = (id, name, box, o) => { eqs[id] = Object.assign({ id, name, box }, o || {}); };
  const X = mf.x0 + 60, XH = mf.x0 + 100, ZI = 1100, yR = wh.y1 + 93, yD = wh.y1 + 33, yc = bx.y1 - 50;
  const FL = t => ({ k: 'floor', t }), EQ = id => ({ k: 'eq', id }), TEE = id => ({ k: 'tee', id }), JN = id => ({ k: 'join', id }), IT = id => ({ k: 'item', id });
  // ---- оборудование ----
  const tk = { x: cx(ek), y: ek.y0 + 150, r: 135, z0: 2100, z1: 2420 }, tD = { x: X + 160, y: yD + 50, r: 100, z0: 720, z1: 1000 };
  const f1 = { x: rl.funnels[0].x, y: rl.funnels[0].y, z: rl.funnels[0].z }, f2 = { x: rl.funnels[1].x, y: rl.funnels[1].y, z: rl.funnels[1].z };
  E('ek', 'Электрокотёл', [ek.x0, ek.x1, ek.y0, ek.y1, 1000, 1750], { info: 'ek' });
  E('wh', 'Водонагреватель', [wh.x0, wh.x1, wh.y0, wh.y1, 0, 1340], { info: 'heater' });
  E('tank', 'Расширительный бак отопления', [tk.x - tk.r, tk.x + tk.r, tk.y - tk.r, tk.y + tk.r, tk.z0, tk.z1 + 30], { pos: '2.9', cyl: tk });
  E('tankD', 'Расширительный бак ГВС', [tD.x - tD.r, tD.x + tD.r, tD.y - tD.r, tD.y + tD.r, tD.z0, tD.z1], { pos: '3.3', cyl: tD, ghost: true });
  E('fun1', 'Воронка сброса клапана котла', [f1.x - 45, f1.x + 45, f1.y - 45, f1.y + 45, f1.z, f1.z + 80], { fun: f1, card: 'fun' });
  E('fun2', 'Воронка сброса клапана водонагревателя', [f2.x - 45, f2.x + 45, f2.y - 45, f2.y + 45, f2.z, f2.z + 80], { fun: f2, card: 'fun' });
  E('mc', 'Коллектор котельной, холодная', [X - 16, X + 16, mf.y0, mf.y1, 444, 476], { pos: '1.10', comb: 'c' });
  E('mh', 'Коллектор котельной, горячая', [XH - 16, XH + 16, mf.y0, mf.y1, 644, 676], { pos: '3.10', comb: 'h' });
  const uS = { y: um.y0 + 90, z: 880 }, uR = { y: um.y0 + 40, z: 680 }, ux0 = um.x0 + 92, ux1 = um.x1 - 33;
  E('ubox', 'Шкаф коллектора тёплого пола', [um.x0, um.x1, um.y0, um.y1, 250, 1050], { pos: '2.5' });
  E('us', 'Гребёнка подачи тёплого пола', [ux0, ux1, uS.y - 16, uS.y + 16, uS.z - 16, uS.z + 16], { pos: '2.5', comb: 's' });
  E('ur', 'Гребёнка обратки тёплого пола', [ux0, ux1, uR.y - 16, uR.y + 16, uR.z - 16, uR.z + 16], { pos: '2.5', comb: 'r' });
  E('wm', 'Стиральная машина', [wm.x0, wm.x1, wm.y0, wm.y1, 20, 850], { card: 'wm' });
  E('dm', 'Сушильная машина', [wm.x0, wm.x1, wm.y0, wm.y1, 870, 1720], { card: 'dm' });
  E('hb', 'Рукомойник', [hb.x0, hb.x1, hb.y0, hb.y1, 720, 990], { card: 'hb' });
  E('hbs', 'Сифон рукомойника', [cx(hb) - 25, cx(hb) + 25, hb.y0 + 105, hb.y0 + 155, 400, 720], { card: 'hb' });
  if (U.drain) E('trap', 'Трап', [U.drain.x - 75, U.drain.x + 75, U.drain.y - 75, U.drain.y + 75, 0, 10], { card: 'trap' });
  // ---- 1. ввод и холодная вода ----
  P('c0', 'c', 32, [[wi.x, wi.y, 0], [wi.x, wi.y, 330]], 'Ввод воды — ПНД 32', FL('из-под ленты через гильзу В1, от скважины'), JN('c1'));
  P('c1', 'c', 25, [[wi.x, wi.y, 330], [wi.x, wi.y, 450], [wi.x, yc, 450], [X, yc, 450], [X, yc, ZI], [X, yR, ZI]], 'Ввод после крана — труба 25 по южной и западной стене', JN('c0'), JN('c2'),
    { way: 'от вводного крана к южной стене, в углу вверх на 1,10 м и по западной стене: фильтр, кран защиты от протечек, редуктор, манометр, место под водоподготовку' });
  I('1.1', 'valve', [wi.x, wi.y, 330], 'z', 'c1', { dn: 32 });
  I('1.2', 'filter', [X, mf.y1 - 10, ZI], 'y', 'c1');
  I('1.3', 'mvalve', [X, mf.y1 - 140, ZI], 'y', 'c1');
  I('1.4', 'reducer', [X, mf.y0 + 130, ZI], 'y', 'c1');
  I('1.5', 'gauge', [X, mf.y0 + 30, ZI], 'y', 'c1');
  L.furniture.filter(f => f.t === 'filter').map(cy).sort((a, b) => b - a).forEach((y, i) => I('1.6' + 'ab'[i], 'treat', [X, y, ZI], 'y', 'c1', { pos: '1.6', ghost: true }));
  P('c2', 'c', 25, [[X, yR, ZI], [X, yR, 460], [X, mf.y0, 460]], 'Холодная к коллектору котельной', JN('c1'), EQ('mc'), { way: 'после водоподготовки вниз и под ней по стене — в торец холодной гребёнки' });
  P('c3', 'c', 20, [[X, yR, 1000], [X, yD, 1000], [X, yD, 150], [cx(wh), yD, 150], [cx(wh), wh.y1 - 5, 150]], 'Холодная к водонагревателю', TEE('c2'), EQ('wh'),
    { way: 'отвод вниз по стене через группу безопасности бака — в нижний патрубок водонагревателя' });
  I('1.7', 'valve', [X, yD, 930], 'z', 'c3'); I('3.1', 'valve', [X, yD, 850], 'z', 'c3'); I('3.2', 'check', [X, yD, 770], 'z', 'c3');
  I('3.3', 'tee', [X, yD, 700], 'z', 'c3', { ghost: true }); I('3.4', 'safety', [X, yD, 630], 'z', 'c3'); I('3.5', 'drain', [X, yD, 250], 'z', 'c3');
  I('3.6', 'union', [cx(wh), yD - 18, 150], 'y', 'c3');
  P('c3t', 'c', 16, [[X, yD, 700], [tD.x, yD, 700], [tD.x, tD.y, 700], [tD.x, tD.y, tD.z0]], 'Отвод к баку ГВС — по желанию', TEE('c3'), EQ('tankD'), { ghost: true, way: 'тройник между обратным и предохранительным клапаном; без бака — заглушка' });
  P('k2', 'k', 12, [[X, yD, 630], [f2.x, yD, 630], [f2.x, f2.y, 630], [f2.x, f2.y, f2.z + 72]], 'Сброс клапана водонагревателя', IT('3.4'), EQ('fun2'), { way: 'трубкой в воронку с разрывом струи' });
  P('k2d', 'k', 32, [[f2.x, f2.y, f2.z], [f2.x, f2.y, 0]], 'Сброс в трап — труба 32', EQ('fun2'), FL('в стяжке с уклоном к боковому входу трапа'));
  P('c4', 'c', 16, [[X, yR, ZI], [X, yR, 1800], [X, ek.y0 + 33, 1800], [ek.x0 + 40, ek.y0 + 33, 1800], [ek.x0 + 40, ek.y0 + 123, 1800], [h.ekS[0] - 10, ek.y0 + 123, 1800], [h.ekS[0] - 10, ek.y0 + 123, 2000], [h.ekS[0] - 10, h.ekR[1], 2000]],
    'Подпитка отопления', JN('c1'), TEE('r1'), { way: 'вверх по западной стене, над водонагревателем и по вентблоку — в обратку между баком и насосом' });
  I('1.8', 'valve', [X, yR, 1230], 'z', 'c4'); I('1.9', 'check', [X, yR, 1330], 'z', 'c4');
  // ---- 3. горячая вода ----
  const hy = cy(wh) + 100;
  P('h1', 'h', 20, [[cx(wh), hy, 1340], [cx(wh), hy, 1480], [XH, hy, 1480], [XH, mf.y0 - 30, 1480], [XH, mf.y0 - 30, 660], [XH, mf.y0, 660]], 'Горячая от водонагревателя к коллектору', EQ('wh'), EQ('mh'),
    { way: 'из верхнего патрубка бака к западной стене, по ней над вводом и вниз — в торец горячей гребёнки' });
  I('3.7', 'union', [cx(wh), hy, 1385], 'z', 'h1'); I('3.8', 'valve', [XH, hy + 113, 1480], 'y', 'h1'); I('3.9', 'mixer', [XH, mf.y0 - 30, 900], 'z', 'h1', { ghost: true });
  P('c5', 'c', 16, [[X, mf.y0 - 30, 460], [X, mf.y0 - 30, 900], [XH, mf.y0 - 30, 900]], 'Холодная к термосмесителю — по желанию', TEE('c2'), IT('3.9'), { ghost: true, way: 'нужна только с термосмесителем' });
  // гребёнки: выходы с кранами вниз, в пол
  const outs = k => mb.pipes.filter(p => p.k === k), oName = p => (p.fx === 'Коллектор санузлов' ? 'коллектор санузлов' : p.fx.toLowerCase() + (p.room === 'kitchen' ? ' кухни' : ''));
  outs('c').forEach((p, i, a) => { const y = mf.y0 + (i + 0.5) * (mf.y1 - mf.y0) / a.length;
    P('co' + i, 'c', p.d, [[X, y, 444], [X, y, 0]], `Холодная: ${oName(p)}`, EQ('mc'), FL(`в стяжке, в гофре — ${oName(p)}, ${(p.L / 1000).toFixed(1).replace('.', ',')} м`));
    I('cov' + i, 'mini', [X, y, 395], 'z', 'co' + i, { pos: '1.10' }); });
  outs('h').forEach((p, i, a) => { const y = mf.y0 + (i + 1) * (mf.y1 - mf.y0) / (a.length + 1);
    P('ho' + i, 'h', p.d, [[XH, y, 644], [XH, y, 0]], `Горячая: ${oName(p)}`, EQ('mh'), FL(`в стяжке, в гофре — ${oName(p)}, ${(p.L / 1000).toFixed(1).replace('.', ',')} м`));
    I('hov' + i, 'mini', [XH, y, 595], 'z', 'ho' + i, { pos: '3.10' }); });
  // ---- 2. котёл и тёплый пол ----
  const [sx, sy] = h.ekS, [rx, ry] = h.ekR, mS = h.mains.find(m => m.kind === 'S').pts, mR = h.mains.find(m => m.kind === 'R').pts, zS = 1880, zR = 2000;
  const eS = mS[mS.length - 1], bR = mR[0];
  P('s1', 's', 20, [[sx, sy, 1750], ...mS.map(p => [p[0], p[1], zS]), [eS[0], eS[1], uS.z], [ux0, eS[1], uS.z]], 'Подача: от котла к коллектору тёплого пола', EQ('ek'), EQ('us'),
    { way: 'из котла вверх на 1,88 м, по вентблоку и стене кухни над машинами, у шкафа вниз — в гребёнку подачи' });
  I('2.1', 'sgroup', [sx + 70, sy, zS], 'x', 's1'); I('2.2', 'tstat', [sx + 200, sy, zS], 'x', 's1'); I('2.3', 'thermo', [sx + 290, sy, zS], 'x', 's1'); I('2.4', 'valve', [sx + 380, sy, zS], 'x', 's1');
  P('k1', 'k', 12, [[sx + 100, sy, 1975], [sx + 100, f1.y, 1975], [f1.x, f1.y, 1975], [f1.x, f1.y, f1.z + 72]], 'Сброс клапана котла', IT('2.1'), EQ('fun1'), { way: 'трубкой вниз по вентблоку в воронку с разрывом струи' });
  P('k1d', 'k', 32, [[f1.x, f1.y, f1.z], [f1.x, f1.y, 0]], 'Сброс в трап — труба 32', EQ('fun1'), FL('в стяжке с уклоном к боковому входу трапа'));
  P('r1', 'r', 20, [[ux0, bR[1], uR.z], [bR[0], bR[1], uR.z], ...mR.map(p => [p[0], p[1], zR]), [rx, ry, 1750]], 'Обратка: от коллектора тёплого пола к котлу', EQ('ur'), EQ('ek'),
    { way: 'из гребёнки обратки вверх на 2,00 м, по стене кухни и вентблоку: кран, фильтр, отвод к баку, подпитка, насос, кран — и вниз в котёл' });
  I('2.7', 'valve', [cx(hb) + 80, bR[1], zR], 'x', 'r1'); I('2.8', 'filterM', [cx(hb) - 70, bR[1], zR], 'x', 'r1');
  I('2.12', 'tee', [sx - 10, ry, zR], 'x', 'r1'); I('2.10', 'pump', [tk.x - 20, ry, zR], 'x', 'r1'); I('2.11', 'valve', [rx, ry, 1850], 'z', 'r1');
  P('r2', 'r', 20, [[sx + 70, ry, zR], [sx + 70, ry, 2075], [tk.x, ry, 2075], [tk.x, tk.y, 2075], [tk.x, tk.y, tk.z0]], 'Отвод к расширительному баку', TEE('r1'), EQ('tank'), { noflow: true, way: 'с обратки перед подпиткой и насосом — над насосом к баку' });
  I('2.9', 'valve', [tk.x, ry + 55, 2075], 'y', 'r2');
  // коллектор тёплого пола: петли вниз в пол, расходомеры на подаче, сервоприводы на обратке, перепуск справа
  const n = uf.loops.length, lx = i => um.x0 + 127 + (n > 1 ? i * (um.x1 - um.x0 - 195) / (n - 1) : 0);
  uf.loops.forEach((l, i) => { const x = Math.round(lx(i)), nm = `${l.id}`;
    P('us' + i, 's', 16, [[x, uS.y, uS.z - 16], [x, uS.y, 0]], `Петля ${nm} — подача`, EQ('us'), FL('в стяжку: тёплый пол'), { loop: l.id });
    P('ur' + i, 'r', 16, [[x + 20, uR.y, 0], [x + 20, uR.y, uR.z - 16]], `Петля ${nm} — обратка`, FL('из стяжки: тёплый пол'), EQ('ur'), { loop: l.id });
    I('fm' + i, 'flow', [x, uS.y, uS.z + 16], 'z', null, { pos: '2.5', loop: l.id }); I('ac' + i, 'servo', [x + 20, uR.y, uR.z + 16], 'z', null, { pos: '2.5', loop: l.id }); });
  I('av1', 'airv', [um.x0 + 106, uS.y, uS.z + 16], 'z', null, { pos: '2.5' }); I('av2', 'airv', [um.x0 + 106, uR.y, uR.z + 16], 'z', null, { pos: '2.5' });
  P('bp', 's', 16, [[ux1, uS.y, uS.z], [ux1 + 18, uS.y, uS.z], [ux1 + 18, uS.y, uR.z], [ux1 + 18, uR.y, uR.z], [ux1, uR.y, uR.z]], 'Перепуск между гребёнками', EQ('us'), EQ('ur'), { way: 'открывается, когда закрыты все петли' });
  I('2.6', 'bypass', [ux1 + 18, uS.y, (uS.z + uR.z) / 2], 'z', 'bp');
  // ---- приборы ----
  const sw = U.stubs.find(s => s.room === 'boiler' && s.net === 'w' && /Стир/.test(s.name)), sk = U.stubs.find(s => s.room === 'boiler' && s.net === 'k' && /Стир/.test(s.name));
  const bw = U.stubs.find(s => s.room === 'boiler' && s.net === 'w' && /Рукомойник/.test(s.name)), bk = U.stubs.find(s => s.room === 'boiler' && s.net === 'k' && /Рукомойник/.test(s.name));
  if (sw && sk) {
    P('cw', 'c', 20, [[sw.x, sw.y, 0], [sw.x, sw.y, 600]], 'Холодная к стиральной машине', FL('от коллектора котельной, в стяжке'), IT('wv'));
    I('wv', 'avalve', [sw.x, sw.y, 600], 'z', 'cw', { card: 'avalve' });
    P('cwh', 'c', 12, [[sw.x, sw.y, 600], [sw.x, sw.y + 52, 600], [wm.x1, sw.y + 52, 600]], 'Шланг стиральной машины', IT('wv'), EQ('wm'), { hose: true });
    P('kw', 'k', 50, [[sk.x, sk.y, 0], [sk.x, sk.y, 650]], 'Слив стиральной и сушильной — стояк 50 с сифоном', FL('под полом к лежаку канализации'), { k: 'open', t: 'сверху входят шланги машин' });
    P('kwh1', 'k', 19, [[wm.x1, sk.y, 760], [sk.x - 10, sk.y, 760], [sk.x - 10, sk.y, 640]], 'Сливной шланг стиральной', EQ('wm'), { k: 'in', id: 'kw' }, { hose: true });
    P('kwh2', 'k', 16, [[wm.x1, sk.y, 960], [sk.x + 10, sk.y, 960], [sk.x + 10, sk.y, 640]], 'Шланг конденсата сушильной', EQ('dm'), { k: 'in', id: 'kw' }, { hose: true });
  }
  if (bw && bk) {
    P('cb', 'c', 20, [[bw.x + 50, bw.y, 0], [bw.x + 50, bw.y, 550]], 'Холодная к рукомойнику', FL('от коллектора котельной, в стяжке'), IT('bv1'));
    P('hbp', 'h', 20, [[bw.x - 50, bw.y, 0], [bw.x - 50, bw.y, 550]], 'Горячая к рукомойнику', FL('от коллектора котельной, в стяжке'), IT('bv2'));
    I('bv1', 'avalve', [bw.x + 50, bw.y, 550], 'z', 'cb', { card: 'avalve' }); I('bv2', 'avalve', [bw.x - 50, bw.y, 550], 'z', 'hbp', { card: 'avalve' });
    P('cbh', 'c', 10, [[bw.x + 50, bw.y, 550], [bw.x + 18, hb.y0 + 34, 722]], 'Гибкая подводка холодной', IT('bv1'), EQ('hb'), { hose: true });
    P('hbh', 'h', 10, [[bw.x - 50, bw.y, 550], [bw.x - 18, hb.y0 + 34, 722]], 'Гибкая подводка горячей', IT('bv2'), EQ('hb'), { hose: true });
    P('kb', 'k', 50, [[bk.x, bk.y, 0], [bk.x, bk.y, 400], [bk.x, hb.y0 + 130, 400]], 'Слив рукомойника — труба 50', FL('под полом к лежаку канализации'), EQ('hbs'));
  }
  // ---- электрика приборов котельной: розетки, вывод кабеля котла, блок управления тёплым полом ----
  const dev = ((L.sys.elec || {}).devices || []).filter(d => d.room === 'boiler');
  const grp = k => ((L.sys.elec || {}).groups || []).find(g => g.key === k) || {};
  const dv = k => dev.find(d => d.g === grp(k).n && (d.k === 'a' || d.k === 'out'));
  const SK = (id, d, name, k) => I(id, d.k === 'out' ? 'outbox' : 'sock', [d.x, d.y + 12, d.h], 'y', null, { card: 'sock', name, g: k, gn: grp(k).n, cable: grp(k).cable, prot: grp(k).prot });
  { const d = dv('ek'); if (d) { SK('e.ek', d, 'Вывод кабеля котла', 'ek'); P('ec1', 'e', 14, [[d.x, d.y + 16, d.h], [d.x, d.y + 16, 1000]], 'Кабель котла 5×2,5', IT('e.ek'), EQ('ek'), { hose: true }); } }
  { const d = dv('dhw'); if (d) { SK('e.dhw', d, 'Розетка водонагревателя', 'dhw'); P('ec2', 'e', 9, [[d.x, d.y + 16, d.h], [d.x, d.y + 16, 1420], [d.x, cy(wh) - 100, 1420], [d.x, cy(wh) - 100, 1340]], 'Шнур водонагревателя', IT('e.dhw'), EQ('wh'), { hose: true }); } }
  { const d = dv('wash'); if (d) { SK('e.wash', d, 'Розетка стиральной машины', 'wash'); P('ec3', 'e', 9, [[d.x, d.y + 14, d.h], [d.x, d.y + 14, 800], [wm.x1, d.y + 14, 800]], 'Шнур стиральной машины', IT('e.wash'), EQ('wm'), { hose: true }); } }
  { const d = dv('dry'); if (d) { SK('e.dry', d, 'Розетка сушильной машины', 'dry'); P('ec4', 'e', 9, [[d.x, d.y + 30, d.h], [d.x, d.y + 30, 1000], [wm.x1, d.y + 30, 1000]], 'Шнур сушильной машины', IT('e.dry'), EQ('dm'), { hose: true }); } }
  { const d = dev.find(q => q.g === grp('misc').n && q.k === 'a' && Math.abs(q.y - um.y0) < 2); if (d) { I('e.ufc', 'ctrl', [d.x, d.y + 25, d.h], 'y', null, { card: 'ufc' });
      P('ec5', 'e', 12, [[d.x, d.y + 25, d.h - 60], [d.x, d.y + 25, 1050]], 'Провода сервоприводов', IT('e.ufc'), EQ('ubox'), { hose: true }); } }
  // ---- трассы в полу котельной — пунктир на полу: куда уходят трубы ----
  const clip = pts => { const out = []; for (let i = 1; i < pts.length; i++) { let [ax, ay] = pts[i - 1], [qx, qy] = pts[i];
      const c1 = v => Math.max(bx.x0, Math.min(bx.x1, v)), c2 = v => Math.max(bx.y0, Math.min(bx.y1, v));
      if ((ax < bx.x0 && qx < bx.x0) || (ax > bx.x1 && qx > bx.x1) || (ay < bx.y0 && qy < bx.y0) || (ay > bx.y1 && qy > bx.y1)) continue;
      out.push([[c1(ax), c2(ay)], [c1(qx), c2(qy)]]); } return out; };
  const traces = [];
  for (const run of rl.runs) for (const s of clip(run)) traces.push({ net: 'k', s, name: 'сброс клапанов — труба 32 в трап' });
  for (const l of U.lines) { if (l.net === 'w' && l.dist) for (const s of clip(l.pts)) traces.push({ net: 'c', s, name: `вода от коллектора — ${l.n} труб в гофре` });
    if (l.net === 'k' && l.id === 'trap') for (const s of clip(l.pts)) traces.push({ net: 'k', s, name: 'от трапа к лежаку канализации' }); }
  // длины открытых труб — для сметы
  const plen = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
  const lenBy = (f) => pipes.filter(f).reduce((s, p) => s + plen(p.pts), 0) / 1000;
  const len = { water: lenBy(p => ['c1', 'c2', 'c3', 'c4', 'h1'].includes(p.id)), heat: lenBy(p => ['s1', 'r1', 'r2', 'bp'].includes(p.id)), relief: lenBy(p => p.net === 'k' && p.d === 12), down32: lenBy(p => p.net === 'k' && p.d === 32) };
  return { pipes, items, eqs, traces, len, box: bx, lev: { ZI, zS, zR } };
}
// ==BP END==

function systemsFbs(S) {
  const { c, W, H, T, walls, rooms, furniture, utils, stubs, lv, byId, crossX, yk, yT, xj } = S;
  const opn = (wall, id) => byId[wall].openings.find(o => o.id === id);
  const win = id => ['N', 'S', 'W'].map(w => opn(w, id)).find(Boolean);
  const fur = (t, k = 0) => furniture.filter(f => f.t === t)[k];
  const rm = id => rooms.find(r => r.id === id);
  const cx = f => (f.x0 + f.x1) / 2, cy = f => (f.y0 + f.y1) / 2;
  const r5 = v => Math.ceil(v / 5 - 1e-9) * 5;
  const fl100 = v => Math.floor(v / 100 + 1e-9) * 100;
  const HM = ENV.h;
  // кровля: свод над кухней-гостиной и холодный чердак над остальным — нужны теплопотерям
  const rf = roofFbs({ c, W, H, T, lwOps: byId.LW ? byId.LW.openings : [] });
  const tAttic = CLIMATE.tOut + 3;

  // ---------- вентиляция: нормы СП 55.13330 (жилые — 1 обмен в час, ванная 50, кухня с электроплитой 60).
  // Приток — в жилые комнаты, вытяжка — из кухни, санузлов и котельной (1 обмен: там стиральная и сушильная).
  // Котёл электрический — воздух на горение не нужен; печь-камин берёт воздух с улицы по своему каналу.
  // Объём — фактический: у кухни-гостиной вместо плоского потолка свод, её объём — из модели кровли
  const vol = id => (id === 'kitchen' && rf.vault && rf.vault.vol > 0 ? rf.vault.vol : rm(id).area * HM);
  const sup = { kitchen: r5(vol('kitchen')), room1: r5(vol('room1')), room2: r5(vol('room2')), room3: r5(vol('room3')) };
  const exh = { bath1: 50, bath2: 50, boiler: r5(vol('boiler')) };
  exh.kitchen = Math.max(60, sum(Object.values(sup)) - exh.bath1 - exh.bath2 - exh.boiler);

  // ---------- теплопотери по помещениям ----------
  const uWall = 1 / (ENV.rsi + ENV.rPlaster + T / 1000 / ENV.lambda + ENV.rse);
  const gsop = (20 - CLIMATE.tAvg) * CLIMATE.days;
  const rNorm = 0.00035 * gsop + 1.4;                       // СП 50.13330, табл. 3: стены жилых зданий
  const env = roomEnvelope(rooms, walls);
  const extOps = {};
  for (const w of walls) if (w.outer) for (const o of w.openings) {
    const m = (o.a + o.b) / 2;
    const p = w.id === 'N' ? [m, c.Tp + 60] : w.id === 'S' ? [m, c.Bo - 60] : w.id === 'W' ? [c.Lp + 60, m] : [c.Rm - 60, m];
    const r = rooms.find(q => inPoly(q.poly, p[0], p[1]));
    if (!r) continue;
    const hh = (o.kind === 'win' ? o.top - o.sill : o.top) / 1000;
    (extOps[r.id] = extOps[r.id] || []).push({ id: o.id, kind: o.kind, area: (o.b - o.a) / 1000 * hh });
  }
  // приток приходит из рекуператора подогретым: t = tн + η·(20 − tн)
  const tSup = CLIMATE.tOut + MVHR.eta * (20 - CLIMATE.tOut);
  const airIn = { kitchen: [sup.kitchen, tSup], room1: [sup.room1, tSup], room2: [sup.room2, tSup],
    room3: [sup.room3, tSup], boiler: [exh.boiler, T_IN.entry], bath1: [exh.bath1, 20], bath2: [exh.bath2, 20], entry: [10, CLIMATE.tOut] };
  const loss = {};
  // пол по грунту — по СП 50.13330.2024, п. Г.7: зоны с ЭППС и потери в стыке пола со стеной (модуль фундамента)
  const fz = floorZones(rooms, W, H, T, ROOF.floor);          // ψ стыка — при верхе пояса на ROOF.floor ниже пола, как в проекте
  for (const r of rooms) {
    const ti = T_IN[r.id], dT = ti - CLIMATE.tOut, e = env[r.id], ops = extOps[r.id] || [];
    const aWin = sum(ops.filter(o => o.kind === 'win').map(o => o.area));
    const aDoor = sum(ops.filter(o => o.kind !== 'win').map(o => o.area));
    const aWall = Math.max(0, e.ext / 1000 * HM - aWin - aDoor);
    let qInt = 0;
    for (const [k, len] of Object.entries(e.nb)) {
      const [id, kind] = k.split(':'), d = ti - T_IN[id];
      if (d >= 3) qInt += (kind === 'b' ? ENV.uBear : GKL.u) * len / 1000 * HM * d;
    }
    const ai = airIn[r.id];
    const parts = { wall: uWall * aWall * dT, win: (ENV.uWin * aWin + ENV.uDoor * aDoor) * dT,
      cf: (rf.uIns * r.area + fz[r.id].K) * dT, int: qInt, air: ai ? Math.max(0, ENV.cAir * ai[0] * (ti - ai[1])) : 0 };
    // кухня-гостиная под сводом: вместо потолка — скат, сверху над потолком комнат — западный фронтон (улица), внутренний
    // фронтон и стенка над котельной (холодный чердак)
    if (r.id === 'kitchen') {
      const v = rf.vault;
      parts.cf = (fz[r.id].K + rf.uIns * v.area) * dT;
      parts.wall += uWall * v.gableW * dT;
      parts.int += (rf.uGableIn * v.gableXW + rf.uClosure * v.closure) * (ti - tAttic);
    }
    loss[r.id] = { id: r.id, name: r.name, ti, area: r.area, aWall, aWin, aDoor, parts, q: ENV.margin * sum(Object.values(parts)) };
  }
  // удельная теплозащитная характеристика (СП 50.13330, п. 5.1 «в» и ф. 5.2, 5.5): при стене тоньше нормы она решает,
  // проходит ли дом. K — оболочка, Вт/°C: стены, окна и двери, потолок и пол; стенки свода к холодному чердаку — с n_t
  const kobK = sum(rooms.map(r => { const q = loss[r.id], dT = q.ti - CLIMATE.tOut; return (q.parts.wall + q.parts.win + q.parts.cf) / dT; }))
    + (rf.vault ? (rf.uGableIn * rf.vault.gableXW + rf.uClosure * rf.vault.closure) * (T_IN.kitchen - tAttic) / (T_IN.kitchen - CLIMATE.tOut) : 0);
  const kobV = sum(rooms.map(r => vol(r.id)));
  const kob = { K: kobK, V: kobV, k: kobK / kobV, tr: (0.16 + 10 / Math.sqrt(kobV)) / (0.00013 * ((20 - CLIMATE.tAvg) * CLIMATE.days) + 0.61) };
  kob.ok = kob.k <= kob.tr;

  // ---------- отопление: электрокотёл греет водяной тёплый пол напрямую (35–45 °C), без бака и смесителей ----------
  // Один коллектор — в котельной на стене кухни. Петли кухни-гостиной уходят от него прямо через перегородку,
  // остальные — в полу через дверь котельной, прихожую и проём в холл. Оба санузла — одна общая петля: сначала
  // ванная, потом душевая. Холл и прихожую греют транзитные участки этих же петель.
  // Все трубы пола в одном уровне; под стационарным шкафом и в плотном пучке у коллектора — локальная изоляция.
  const mid = o => (o.a + o.b) / 2;
  const ok6 = win('ОК-06'), ok5 = win('ОК-05'), ok4 = win('ОК-04'), ok3 = win('ОК-03'), ok1 = win('ОК-01'), ok2 = win('ОК-02');
  const d2 = opn('XW', 'Д-2'), d3 = opn('Bw', 'Д-3'), d4 = opn('Bw', 'Д-4'), d5 = opn('LW', 'Д-5'), d6 = opn('LW', 'Д-6'), d7 = opn('P1low', 'Д-7');
  const pE = opn('LW', 'проём прихожая — холл');
  const PI = UFHC.pitch, ED = UFHC.edge, PS = 30;          // условный шаг выводов труб из шкафа, не шаг резьбовых портов
  const qFloor = (ts, ti) => 8.92 * Math.pow(Math.max(0, ts - ti), 1.1);        // EN 1264, Вт/м²
  const plen = pts => sum(pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])));
  const clean = pts => pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.5);
  // под встроенной мебелью, ванной, душем и унитазом петель нет; под печью и перед её дверцей — тоже
  const FIXED = new Set(['base', 'fridge', 'wardrobe', 'closet', 'tub', 'shower', 'toilet', 'bench']);
  const stove = fur('stove');
  const obst = furniture.filter(f => FIXED.has(f.t)).map(f => ({ x0: f.x0 - 60, x1: f.x1 + 60, y0: f.y0 - 60, y1: f.y1 + 60 }));
  obst.push({ x0: stove.x0 - 250, x1: stove.x1 + 250, y0: c.Tp - 10, y1: stove.y1 + 500 });
  const base = { step: UFHC.step, edge: ED, pitch: PI, maxLoop: UFHC.maxLoop, ts: UFHC.ts };
  const tub = fur('tub'), t1 = fur('toilet', 0), shw = fur('shower'), t2 = fur('toilet', 1), bench = fur('bench'), hb = fur('handbasin');
  const st100 = UFHC.stepBath, yKp = c.BTp + 60;
  const key = (room, p) => room + ':' + p.loop + ':' + p.kind;

  // раскладка петель и трассы от коллектора; ext — подводка до комнаты в одну сторону с подъёмом к коллектору
  // (по ней раскладка решает, на сколько петель делить комнату, чтобы петля была не длиннее 80 м)
  const route = ext => {
    const lay = {};
    const run = (id, cfg) => {
      const cf = Object.assign({}, base, cfg, { ext: ext[id] });
      lay[id] = Object.assign(ufhRoomLayout(rm(id).poly, obst, cf), { cfg: cf, id });
    };
    // кухня-гостиная: трубы приходят из котельной сквозь перегородку и поднимаются вдоль несущей стены
    const kCfg = { side: 'E', wall: c.XWm, inU: c.BTm - 50, inStep: 80, count: 3 };
    run('kitchen', kCfg);
    kCfg.inU = c.BTm - 50 - (lay.kitchen.pipes.length - 1) * kCfg.inStep;
    run('kitchen', kCfg);
    run('room3', { side: 'S', wall: c.Bm, door: [d4.a, d4.b], count: 2 });
    run('room1', { side: 'N', wall: c.LWp, door: [d6.a, d6.b], count: 2, step: 175 });
    run('room2', { side: 'S', wall: c.Bm, door: [pE.a + 75, pE.a + 475], count: 2, step: 125 });
    // холл: трубы комнаты №2 идут из проёма прямо на север сквозь перегородку, комнат №3 и №1 — пучком на восток
    const r2 = lay.room2.pipes.map(p => ({ room: 'room2', p, pass: p.uIn, straight: true }));
    const r3 = lay.room3.pipes.map(p => ({ room: 'room3', p, north: true })).sort((a, b) => a.p.uIn - b.p.uIn);
    const r1 = lay.room1.pipes.map(p => ({ room: 'room1', p })).sort((a, b) => b.p.uIn - a.p.uIn);
    const east = [...r3, ...r1];
    const x0e = Math.max(...r2.map(r => r.pass)) + 100;
    const pStep = Math.min(100, (pE.b - 100 - x0e) / Math.max(1, east.length - 1));
    const lStep = (c.LWm - c.Bp - 200) / Math.max(1, east.length - 1);
    east.forEach((e, j) => { e.pass = x0e + pStep * j; e.turn = e.p.uIn; e.level = c.Bp + 100 + lStep * j; });
    // дверь котельной: трубы к проёму в холл (западные в проёме идут севернее), южнее — подача и обратка санузлов
    const toPass = [...r2, ...east].sort((a, b) => a.pass - b.pass);
    const yD0 = d2.a + 40;
    const doorPitch = 50; // осевой шаг в двери; 14 труб, оболочка до Ø34, полоса 684 мм
    toPass.forEach((w, k) => { w.yd = yD0 + doorPitch * k; });
    const bathS = { room: 'bath', kind: 'S', yd: yD0 + doorPitch * toPass.length }, bathR = { room: 'bath', kind: 'R', yd: yD0 + doorPitch * (toPass.length + 1) };
    // коллектор: выходы кухни — западнее, остальные — восточнее; чем западнее выход, тем южнее труба уходит к двери
    const kp = lay.kitchen.pipes.slice().sort((p, q) => q.idx - p.idx);
    const M0 = hb.x1 + 30;
    kp.forEach((p, k) => { p.port = M0 + 100 + PS * k; });
    const eastPorts = [bathR, bathS, ...toPass.slice().reverse()];
    const e0 = kp[kp.length - 1].port + 60;
    eastPorts.forEach((e, k) => { e.port = e0 + PS * k; });
    const man = { x0: M0, x1: eastPorts[eastPorts.length - 1].port + 60, y0: c.BTp, y1: c.BTp + 120, face: 'S' };
    const outPath = {};
    for (const w of toPass) {
      const pts = [[w.port, yKp], [w.port, w.yd], [c.XWp, w.yd], [w.pass, w.yd]];
      if (w.straight) pts.push([w.pass, c.Bm]);
      else pts.push([w.pass, w.level], [w.turn, w.level], [w.turn, w.north ? c.Bm : c.LWp]);
      outPath[key(w.room, w.p)] = clean(pts);
    }
    for (const p of kp) {
      const lane = c.XWm - (ED + p.idx * PI);
      outPath[key('kitchen', p)] = clean([[p.port, yKp], [p.port, p.uIn], [lane, p.uIn]]);
    }
    return { lay, toPass, kp, bathS, bathR, man, outPath };
  };
  const ext = { kitchen: 1000, room1: 10000, room2: 5000, room3: 10000 };
  let R = null;
  for (let it = 0; it < 4; it++) {
    R = route(ext);
    const need = {};
    for (const [k, pts] of Object.entries(R.outPath)) { const id = k.split(':')[0]; need[id] = Math.max(need[id] || 0, plen(pts) + 600); }
    const grow = Object.keys(ext).filter(id => need[id] > ext[id] + 1);
    if (!grow.length) break;
    for (const id of grow) ext[id] = Math.ceil(need[id] / 100) * 100;
  }
  const { lay, toPass, kp, bathS, bathR, man, outPath } = R;
  furniture.push(Object.assign({ t: 'ufhbox', cat: 's', label: 'Коллектор тёплого пола' }, man));

  // общая петля санузлов: ванная (ряды между стеной холла и ванной), щель в перегородке между ванной и унитазом,
  // душевая (ряды южнее душа и унитаза). Разворот змейки — не ближе 100 мм к выпуску раковины
  const drain = room => stubs.find(s => s.net === 'k' && s.room === room && s.name === 'Раковина');
  const clr = (x0, room) => Math.max(x0, Math.ceil((drain(room).x + 100) / 10) * 10);
  const gapX = Math.round(((Math.max(tub.x1, shw.x1) + Math.min(t1.x0, t2.x0)) / 2) / 10) * 10;
  const b1x0 = clr(c.BATHp + ED, 'bath1'), b1x1 = c.RLm - ED;
  // ряды — от ванны к стене холла: нижний ряд у ванны, а переход к щели идёт вплотную перед унитазом
  const b1rows = []; for (let y = tub.y0 - 60 - st100 / 2; y >= c.LWp + ED + st100 / 2; y -= st100) b1rows.unshift(y);
  if (b1rows.length % 2 === 0) b1rows.shift();             // нечётное число рядов: последний идёт на восток, к щели
  const b2x0 = clr(c.W2p + ED, 'bath2'), b2x1 = c.RLm - ED;
  const b2rows = []; for (let y = Math.max(shw.y1, t2.y1) + 60 + st100 / 2; y <= c.Bo - ED - st100 / 2; y += st100) b2rows.push(y);
  if (b2rows.length % 2 === 1) b2rows.pop();               // чётное: последний ряд приходит к стене шкафа прихожей
  // перед унитазом душевой — свои короткие ряды от щели до восточной стены, чтобы ногам было тепло
  const b2front = []; for (let y = t2.y1 + 60 + st100 / 2; y <= b2rows[0] - st100 - 0.5; y += st100) b2front.push(y);
  if (b2front.length % 2) b2front.pop();
  const xS = c.BATHm - 70;                                  // подача поднимается в прихожей вдоль стены санузла
  const supplyB = clean([[bathS.port, yKp], [bathS.port, bathS.yd], [xS, bathS.yd], [xS, b1rows[0]], [c.BATHp, b1rows[0]]]);
  const rowsB = [];
  b1rows.forEach((y, i) => { if (i % 2 === 0) rowsB.push([b1x0, y], [b1x1, y]); else rowsB.push([b1x1, y], [b1x0, y]); });
  const yLast = Math.min(b1rows[b1rows.length - 1] + st100, t1.y0 - 60);
  rowsB.push([b1x1, yLast], [gapX, yLast]);
  b2front.forEach((y, i) => { if (i % 2 === 0) rowsB.push([gapX, y], [b2x1, y]); else rowsB.push([b2x1, y], [gapX, y]); });
  rowsB.push([gapX, b2rows[0]]);
  b2rows.forEach((y, i) => { if (i % 2 === 0) rowsB.push([i === 0 ? gapX : b2x0, y], [b2x1, y]); else rowsB.push([b2x1, y], [b2x0, y]); });
  const yOut = b2rows[b2rows.length - 1];
  // Продолжаем обратку санузлов по свободной части прихожей: без новой петли и второго слоя.
  const xUp = Math.ceil((bench.x1 + 100) / 10) * 10;
  const entryWard = furniture.find(f => f.t === 'wardrobe' && f.x0 > c.XWp && f.x1 < c.W2p && f.y0 > c.LWp);
  const xDown = (entryWard ? entryWard.x0 : c.W2m - 650) - 100;
  const yEntryTop = bathR.yd + 150, nEntry = 9;
  const entryReturn = [[xDown, yOut]];
  for (let i = 0; i < nEntry; i++) {
    const x = xDown - (xDown - xUp) * i / (nEntry - 1);
    if (i) entryReturn.push([x, i % 2 ? yEntryTop : yOut]);
    entryReturn.push([x, i % 2 ? yOut : yEntryTop]);
  }
  const retB = clean([[b2x0, yOut], ...entryReturn, [xUp, bathR.yd], [bathR.port, bathR.yd], [bathR.port, yKp]]);
  const rowArea = (y0, y1) => {
    let a = 0;
    for (let i = 0; i + 1 < rowsB.length; i++) { const p = rowsB[i], q = rowsB[i + 1]; if (Math.abs(p[1] - q[1]) < 0.5 && p[1] > y0 && p[1] < y1) a += Math.abs(q[0] - p[0]) * st100 / 1e6; }
    return a;
  };
  const areaB1 = rowArea(c.LWp, c.BMm), areaB2 = rowArea(c.BMp, c.Bo);

  // петли: подача (от коллектора по подводке и полосе), змейка по комнате, обратка (по полосе и подводке назад)
  const loops = [];
  const ufhRoom = {};
  for (const id of ['kitchen', 'room2', 'room3', 'room1']) {
    const L = lay[id], cf = L.cfg, ti = T_IN[id];
    let qR = 0, aR = 0;
    for (const l of L.loops) {
      const sOut = outPath[key(id, l.S)], rOut = outPath[key(id, l.R)].slice().reverse();
      const supply = clean([...sOut, ...l.supply]);
      const ret = clean([...l.ret, ...rOut]);
      const rows = clean([supply[supply.length - 1], ...l.path, ret[0]]);
      const q = l.area * qFloor(cf.ts, ti);
      const len = plen(supply) + plen(rows) + plen(ret) + 2 * 600;        // + подъёмы к коллектору
      loops.push({ id: '', room: id, rooms: [id], step: cf.step, ts: cf.ts, ti, area: l.area, q, len,
        supply, rows, ret, lowerSupply: sOut, lowerReturn: rOut, floorSupply: l.supply, floorReturn: l.ret,
        transit: plen(sOut) + plen(rOut), c: l.c, box: l.box, sIn: l.inS, rIn: l.inR });
      qR += q; aR += l.area;
    }
    ufhRoom[id] = { q: qR, area: aR, n: L.loops.length };
  }
  {
    const rows = clean([supplyB[supplyB.length - 1], ...rowsB]);
    const q1 = areaB1 * qFloor(UFHC.tsBath, T_IN.bath1), q2 = areaB2 * qFloor(UFHC.tsBath, T_IN.bath2);
    const xs = rows.map(p => p[0]), ys = rows.map(p => p[1]);
    loops.push({ id: '', room: 'bath1', rooms: ['bath1', 'bath2'], step: st100, ts: UFHC.tsBath, ti: T_IN.bath1, area: areaB1 + areaB2, q: q1 + q2,
      len: plen(supplyB) + plen(rows) + plen(retB) + 2 * 600, supply: supplyB, rows, ret: retB,
      lowerSupply: supplyB, lowerReturn: retB, floorSupply: [], floorReturn: [], transit: plen(supplyB) + plen(retB),
      c: [(b1x0 + b1x1) / 2, (b1rows[0] + b1rows[b1rows.length - 1]) / 2], c2: [(b2x0 + b2x1) / 2, (b2rows[0] + b2rows[b2rows.length - 1]) / 2],
      box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } });
    ufhRoom.bath1 = { q: q1, area: areaB1, n: 1 };
    ufhRoom.bath2 = { q: q2, area: areaB2, n: 1, shared: 'bath1' };
  }
  // номера — по выходам коллектора с запада на восток
  loops.sort((p, q) => p.supply[0][0] - q.supply[0][0]);
  loops.forEach((l, i) => { l.id = 'ТП' + (i + 1); l.port = { S: l.supply[0], R: l.ret[l.ret.length - 1] }; l.trace = traceLoop(l); });
  const ufhQ = id => (ufhRoom[id] ? ufhRoom[id].q : 0);

  // ---------- оценка теплоотдачи транзита в холле и прихожей ----------
  // погонная теплоотдача трубы в стяжке под плиткой ≈ K(шаг)·шаг по EN 1264: по половине шага с каждой стороны,
  // сосед дальше 300 мм не мешает. Вода в мороз: подача ~40 °C, обратка ~34 °C. Тепловая оценка предварительная: не заменяет расчёт стяжки и покрытия
  const KH = [[0.05, 7.0], [0.1, 6.4], [0.15, 5.8], [0.2, 5.2], [0.25, 4.6], [0.3, 4.1]];
  const kh = s => {
    s = Math.min(0.3, Math.max(0.05, s));
    for (let i = 1; i < KH.length; i++) if (s <= KH[i][0] + 1e-9) { const [a, ka] = KH[i - 1], [b, kb] = KH[i]; return ka + (kb - ka) * (s - a) / (b - a); }
    return KH[KH.length - 1][1];
  };
  const TW = { supply: 40, rows: 37, ret: 34 };
  const pipeSegs = [];
  for (const l of loops) for (const k of ['supply', 'rows', 'ret']) { const P = l[k]; for (let i = 1; i < P.length; i++) pipeSegs.push({ a: P[i - 1], b: P[i], t: TW[k], tr: k !== 'rows', l }); }
  // тепло транзита считаем и по петлям: его несёт вода этих петель — оно войдёт в их расход
  const transitQ = id => {
    const r = rm(id), ti = T_IN[id], by = new Map();
    let q = 0, len = 0;
    for (const s of pipeSegs) {
      if (!s.tr) continue;
      const [x1, y1] = s.a, [x2, y2] = s.b, Ls = Math.hypot(x2 - x1, y2 - y1);
      if (Ls < 1) continue;
      const hz = Math.abs(y1 - y2) < 0.5, n = Math.ceil(Ls / 50);
      // соседние трубы той же ориентации — один раз на отрезок, а не на каждую точку
      // дальше 300 мм труба не влияет (шаг ограничен 300), поэтому берём только ближние — результат тот же
      const near = [];
      const a0 = hz ? Math.min(x1, x2) : Math.min(y1, y2), a1 = hz ? Math.max(x1, x2) : Math.max(y1, y2);
      const k0 = (hz ? Math.min(y1, y2) : Math.min(x1, x2)) - 301, k1 = (hz ? Math.max(y1, y2) : Math.max(x1, x2)) + 301;
      for (const o of pipeSegs) {
        if (o === s || (Math.abs(o.a[1] - o.b[1]) < 0.5) !== hz) continue;
        const q = hz ? [Math.min(o.a[0], o.b[0]), Math.max(o.a[0], o.b[0]), o.a[1]] : [Math.min(o.a[1], o.b[1]), Math.max(o.a[1], o.b[1]), o.a[0]];
        if (q[1] < a0 || q[0] > a1 || q[2] < k0 || q[2] > k1) continue;
        near.push(q);
      }
      for (let j = 0; j < n; j++) {
        const x = x1 + (x2 - x1) * (j + 0.5) / n, y = y1 + (y2 - y1) * (j + 0.5) / n;
        if (!inPoly(r.poly, x, y)) continue;
        let sA = 300, sB = 300;
        const at = hz ? x : y, c0 = hz ? y : x;
        for (const [lo, hi, c] of near) {
          const d = c - c0;
          if (at < lo || at > hi || Math.abs(d) < 1) continue;
          if (d > 0) sA = Math.min(sA, d); else sB = Math.min(sB, -d);
        }
        const kl = (kh(sA / 1000) * sA + kh(sB / 1000) * sB) / 2000;     // Вт/(м·°C)
        const dq = kl * (s.t - ti) * Ls / n / 1000;
        q += dq; len += Ls / n; by.set(s.l, (by.get(s.l) || 0) + dq);
      }
    }
    return { q, len, by };
  };
  const transit = { entry: transitQ('entry'), hall: transitQ('hall'), ins: 1 };
  for (const id of ['entry', 'hall']) {
    // Ограничиваем оценку теплоотдачей всей доступной площади при условных 24 °C поверхности.
    const r = rm(id), freeArea = r.area, q0 = transit[id].q;
    transit[id].q = Math.min(transit[id].q, freeArea * qFloor(24, T_IN[id]));
    const f = q0 > 0 ? transit[id].q / q0 : 0;
    for (const [l, v] of transit[id].by) l.qTr = (l.qTr || 0) + v * f;
    ufhRoom[id] = { q: transit[id].q, area: freeArea, n: 0, transit: true };
  }

  // ---------- чего не хватает полу в мороз: конвекторы и полотенцесушители; кондиционеры только охлаждают ----------
  const roomQ = id => loss[id].q;
  const pickConv = q => CONV.find(w => w >= q) || CONV[CONV.length - 1];
  const CONVW = { 500: 460, 750: 560, 1000: 660, 1500: 860, 2000: 1000 };
  const convs = [];
  const conv = (room, extra, wall, cx0, gain = 0) => {
    const ids = [room, ...extra];
    const need = sum(ids.map(roomQ)), floor = sum(ids.map(ufhQ)), q = need - floor - gain;
    if (q < 100) return;
    const w = pickConv(q), L = CONVW[w];
    const r = wall === 'N' ? { x0: cx0 - L / 2, x1: cx0 + L / 2, y0: c.Tp + 20, y1: c.Tp + 100, face: 'S' }
      : { x0: cx0 - L / 2, x1: cx0 + L / 2, y0: c.Bo - 100, y1: c.Bo - 20, face: 'N' };
    convs.push(Object.assign(r, { id: '', room, extra, need, floor, gain, q, w, L, short: w < q }));
  };
  conv('room2', [], 'N', mid(ok5));
  conv('room3', [], 'N', mid(ok4));
  conv('room1', ['wardrobe'], 'S', mid(ok3));
  conv('boiler', [], 'S', mid(ok1), 150);                       // котёл, бойлер и трубы отдают ~150 Вт
  // кухня-гостиная: полу не хватает в мороз — конвектор под окном ОК-06 (на отключения — печь)
  conv('kitchen', [], 'N', mid(ok6));
  // прихожая: свой конвектор у стены кухни — когда термостаты закрывают петли комнат, транзитные трубы остывают;
  // транзит может стоять долго, поэтому конвектор держит прихожую и холл без него — по их теплопотерям
  { const need = roomQ('entry') + roomQ('hall'), w = pickConv(need), L = CONVW[w], y0 = c.LWp + 250;
    convs.push({ x0: c.XWp + 20, x1: c.XWp + 100, y0, y1: y0 + L, face: 'E', id: '', room: 'entry', extra: ['hall'], need, floor: ufhQ('entry') + ufhQ('hall'), gain: 0,
      q: need, w, L, short: w < need, own: true }); }
  convs.forEach((r, i) => { r.id = 'К' + (i + 1); });
  const towels = [];
  const towel = (id, room, r) => {
    const q = Math.max(0, roomQ(room) - ufhQ(room)), w = ETOWEL.find(v => v >= q) || ETOWEL[ETOWEL.length - 1];
    towels.push(Object.assign(r, { id, room, need: roomQ(room), floor: ufhQ(room), q, w, short: w < q }));
  };
  towel('П1', 'bath1', { x0: c.RLm - 90, x1: c.RLm - 20, y0: c.LWp + 300, y1: c.LWp + 800, face: 'W', th: 800 });
  towel('П2', 'bath2', { x0: mid(ok2) - 250, x1: mid(ok2) + 250, y0: c.Bo - 90, y1: c.Bo - 20, face: 'N', th: 800 });
  for (const r of convs) furniture.push({ t: 'conv', cat: 's', x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1, face: r.face, hid: r.id });
  for (const t of towels) furniture.push({ t: 'towel', cat: 's', x0: t.x0, x1: t.x1, y0: t.y0, y1: t.y1, face: t.face, th: t.th, hid: t.id, electric: true });
  // сколько недостаёт полу без конвекторов (для пояснений)
  const acNeed = { kitchen: Math.max(0, roomQ('kitchen') - ufhQ('kitchen')), hall: Math.max(0, roomQ('hall') + roomQ('entry') - ufhQ('hall') - ufhQ('entry')) };

  // ---------- котёл и подводка к коллектору ----------
  const qTotal = sum(Object.values(loss).map(l => l.q));
  const ufhTotal = sum(loops.map(l => l.q)) + transit.entry.q + transit.hall.q;
  const ekKW = EKS.find(k => k * 1000 >= ufhTotal * 1.2) || EKS[EKS.length - 1];
  const ek = fur('ek');
  const ekR = [ek.x0 + 110, c.VBB + 40], ekS = [ek.x1 - 110, c.VBB + 90];       // выходы котла: обратка у стены, подача дальше
  // к коллектору — по стенам котельной на высоте 2,0 м (над машинами и рукомойником), опускаются в шкаф слева
  const mains = [
    { kind: 'S', to: 'K', d: 20, wall: true, h: 2000, pts: [ekS, [c.VB + 90, ekS[1]], [c.VB + 90, c.BTp + 90], [man.x0 + 60, c.BTp + 90]] },
    { kind: 'R', to: 'K', d: 20, wall: true, h: 2000, pts: [[man.x0 + 30, c.BTp + 40], [c.VB + 40, c.BTp + 40], [c.VB + 40, ekR[1]], ekR] }
  ];
  // горячая вода — отдельный электрический водонагреватель: ночью и коротким дневным догревом (dhwCalc)
  const dhw = dhwCalc(DHW);
  // за сезон: теплопотери без запаса, по градусо-суткам, минус бытовое тепло; всё — электричеством
  const qNet = qTotal / ENV.margin / 1000, qAvg = qNet * (20 - CLIMATE.tAvg) / (20 - CLIMATE.tOut) - GAINS;
  const year = { heat: qAvg * 24 * CLIMATE.days, dhw: dhw.year };
  year.elec = year.heat / 0.99 + year.dhw / 0.95;
  // печь-камин: дымоход из верха печи вертикально через потолок и кровлю, воздух на горение — с улицы под полом
  const chim = { x: cx(stove), y: stove.y0 + 180, d: STOVE.flue, out: STOVE.flueOut };
  const stoveAir = { pts: [[cx(stove) + 120, c.Tp], [cx(stove) + 120, stove.y0 + 120]], d: 100, x: cx(stove) + 120, y: c.Tp };
  // проходы труб сквозь перегородки — отверстия у пола, оставить при кладке; at — оси труб вдоль стены
  const r2x = toPass.filter(w => w.room === 'room2').map(w => w.pass);
  const holes = [
    { wall: 'BT', from: 'boiler', to: 'kitchen', what: 'петли кухни-гостиной', along: 'x', at: kp.map(p => p.port), pos: c.BTp, face: 'S',
      ref: 'от восточной (несущей) стены котельной', d: kp.map(p => c.XWm - p.port) },
    { wall: 'Bw', from: 'hall', to: 'room2', what: 'петля комнаты №2', along: 'x', at: r2x, pos: c.Bp, face: 'S',
      ref: 'от западной стены холла', d: r2x.map(x => x - c.XWp) },
    { wall: 'BATH', from: 'entry', to: 'bath1', what: 'подача петли санузлов', along: 'y', at: [b1rows[0]], pos: c.BATHm, face: 'W',
      ref: 'от северной стены санузла', d: [b1rows[0] - c.LWp] },
    { wall: 'BM', from: 'bath1', to: 'bath2', what: 'петля санузлов: из ванной в душевую', along: 'x', at: [gapX], pos: c.BMm, face: 'N',
      ref: 'от восточной стены санузлов', d: [c.RLm - gapX] },
    { wall: 'W2', from: 'bath2', to: 'entry', what: 'обратка петли санузлов, дальше под шкафом прихожей', along: 'y', at: [yOut], pos: c.W2p, face: 'E',
      ref: 'от южной стены', d: [c.Bo - yOut] }
  ];
  for (const l of loops) {
    l.trace = traceLoop(l);
    l.lenOrthogonal = l.len;
    l.len = l.trace.length + 1200;
  }
  const ufh = { loops, man, rooms: ufhRoom, lay, holes, transit, ext,
    area: sum(loops.map(l => l.area)), q: ufhTotal, len: sum(loops.map(l => l.len)), n: loops.length };
  const lengths = loops.map(l => l.len);
  ufh.balance = { min: Math.min(...lengths), max: Math.max(...lengths), mean: sum(lengths) / lengths.length,
    target: UFHC.target, spread: Math.max(...lengths) - Math.min(...lengths) };
  for (const l of loops) { l.activeLen = traceInsideRooms(l.trace, S.rooms.filter(r => l.rooms.includes(r.id)).map(r => r.poly));
    l.feedLen = l.len - l.activeLen; l.qTr = l.qTr || 0; l.flow = (l.q + l.qTr) / (69.8 * 5); }
  // гидравлика: расход по теплу петли — в комнате и на транзите через холл и прихожую — при ΔT = 5 °C; это и настройка
  // расходомера, л/мин; потери в трубе 16 × 2 (внутри 12 мм)
  // по Блазиусу, вода ~40 °C, +30 % на повороты и клапаны петли; напор насоса — самая тяжёлая петля + коллектор и котёл
  { const dIn = 0.012, nu = 0.66e-6, A = Math.PI * dIn * dIn / 4;
    for (const l of loops) {
      const v = l.flow / 60000 / A, Re = v * dIn / nu, lam = Re < 2300 ? 64 / Math.max(Re, 1) : 0.316 / Math.pow(Re, 0.25);
      Object.assign(l, { v, Re, dp: lam * (l.len / 1000) / dIn * 1000 * v * v / 2 * 1.3 / 1000 });      // кПа
    }
    const dpMax = Math.max(...loops.map(l => l.dp));
    ufh.hyd = { Q: sum(loops.map(l => l.flow)), dpMax, man: 5, boiler: 10, head: dpMax + 15 };
    ufh.hyd.m = ufh.hyd.head / 9.81; ufh.hyd.crit = loops.find(l => l.dp === dpMax).id; }
  const d2y = [...toPass.map(w => w.yd), bathS.yd, bathR.yd];
  const heat = { uWall, rWall: 1 / uWall, rNorm, rMin: 0.63 * rNorm, kob, gsop, loss: Object.values(loss), ufh, convs, towels, mains,
    qTotal, qNet, qAvg, ekKW, ek, ekS, ekR, dhw, year, acNeed, stove: { f: stove, chim, air: stoveAir, kw: STOVE.kw },
    cross: { d2: d2y, passX: toPass.map(w => w.pass), d6: lay.room1.pipes.map(p => p.uIn), d4: lay.room3.pipes.map(p => p.uIn) } };

  // ---------- вентиляция: точки на плане ----------
  const vp = [], ducts = [], flows = [];
  const V = (kind, x, y, q, room, ex) => vp.push(Object.assign({ kind, x, y, q, room }, ex || {}));
  // рекуператор — под потолком холла, в коробе из ГКЛ с лючком (тепло, конденсат — в канализацию санузла рядом);
  // воздуховоды — по чердаку в утеплителе; с улицы и на улицу — через решётки в восточном фронтоне
  const bb = id => { const p = rm(id).poly; return { x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), y0: Math.min(...p.map(q => q[1])), y1: Math.max(...p.map(q => q[1])) }; };
  const hl = bb('hall'), r1b = bb('room1'), r2b = bb('room2'), r3b = bb('room3');
  // воздуховоды лежат на балках перекрытия в три яруса, чтобы нигде не проходить друг сквозь друга: приток — прямо на балках
  // (в утеплителе), вытяжка — над ним, холодные уличные — поверх. Всё, что идёт вверх сквозь потолок (патрубки установки,
  // диффузоры, клапаны), стоит в просвете между балками: x сдвигается от балки не меньше чем на полдиаметра + 35 мм
  // Лежень под коньком выше балок на 150 мм: вытяжка идёт над ним, приток переваливает через него на ярусе вытяжки
  const lev = { sup: rf.z.joistT + 70, ext: rf.z.lezh + 75, out: rf.z.lezh + 235 };
  const jx = [...rf.joists, ...(rf.sisters || [])].map(j => j.xc).sort((a, b) => a - b), jb = ROOF.joist.b / 2;
  const bayX = (x, D) => {
    const need = D / 2 + jb + 10, bad = v => jx.some(q => Math.abs(q - v) < need);
    if (!bad(x)) return x;
    for (let d = 5; d <= 400; d += 5) { if (!bad(x - d)) return x - d; if (!bad(x + d)) return x + d; }
    return x;
  };
  // установка — так, чтобы балка шла между левыми и правыми патрубками
  const uX = (() => {
    const x0 = c.RLm - 1100, ok = v => bayX(v - 250, 125) === v - 250 && bayX(v + 250, 160) === v + 250;
    for (let d = 0; d <= 400; d += 5) { if (ok(x0 - d)) return x0 - d; if (ok(x0 + d)) return x0 + d; }
    return x0;
  })(), uY = (hl.y0 + hl.y1) / 2;
  const zC = rf.z.ceil, unit = { x0: uX - MVHR.w / 2, x1: uX + MVHR.w / 2, y0: uY - MVHR.d / 2, y1: uY + MVHR.d / 2, z0: zC - MVHR.h - 20, z1: zC - 20,
    box: { x0: uX - MVHR.w / 2 - 300, x1: uX + MVHR.w / 2 + 300, y0: hl.y0, y1: hl.y1, z: zC - MVHR.h - 70 } };
  const uO = [uX + 250, unit.y0 + 120], uE = [uX + 250, unit.y1 - 120], uS = [uX - 250, unit.y0 + 120], uXp = [uX - 250, unit.y1 - 120];   // патрубки: улица, выброс, приток, вытяжка
  V('unit', uX, uY, sup.kitchen + sup.room1 + sup.room2 + sup.room3, 'hall', { ports: { o: uO, e: uE, s: uS, x: uXp } });
  const gx = W - T;                                                      // внутренняя грань восточного фронтона
  V('gIn', W, MVHR.gIn, null, null, { dir: [-1, 0], z: MVHR.gZ });
  V('gOut', W, MVHR.gOut, null, null, { dir: [1, 0], z: MVHR.gZ });
  // приток: в комнаты — потолочные диффузоры ближе к окну, в кухню-гостиную — две решётки высоко в стене у чердака
  const dS2 = [bayX(Math.round((r2b.x0 + r2b.x1) / 2 / 10) * 10 - 300, 125), Math.round((r2b.y0 + r2b.y1) / 2 - 300)];
  const dS3 = [bayX(Math.round(((r3b.x0 + r3b.x1) / 2) / 10) * 10 + 300, 125), dS2[1]];
  const dS1 = [bayX(Math.round(((r1b.x0 + r1b.x1) / 2) / 10) * 10, 125), Math.round((r1b.y0 + r1b.y1) / 2 + 300)];
  V('sup', dS2[0], dS2[1], sup.room2, 'room2');
  V('sup', dS3[0], dS3[1], sup.room3, 'room3');
  V('sup', dS1[0], dS1[1], sup.room1, 'room1');
  const kY = [Math.round((c.Tp + (c.Tp + c.BTm) / 2) / 2 / 10) * 10, Math.round(((c.Tp + c.BTm) / 2 + c.BTm) / 2 / 10) * 10];
  for (const y of kY) V('supW', c.XWm, y, sup.kitchen / 2, 'kitchen', { dir: [-1, 0], z: lev.sup });
  const hob = fur('hob');
  // вытяжка: санузлы — потолочные клапаны, кухня — решётка высоко в стенке над котельной (воздуховод — через чердак котельной)
  const fX = bayX(c.RLm - 480, 125), f1 = [fX, c.LWp + 400], f2 = [fX, c.BMp + 300];
  V('ext', f1[0], f1[1], exh.bath1, 'bath1');
  V('ext', f2[0], f2[1], exh.bath2, 'bath2');
  const kX = Math.round((c.Lp + c.XWm) / 2 / 10) * 10 + 900;
  V('extW', kX, c.BTm, exh.kitchen, 'kitchen', { dir: [0, 1], z: lev.ext });
  V('hood', cx(hob), c.BTm - 130, null, 'kitchen');
  // вентблок: три канала в ряд, каждый — под своим просветом между стропилами, не ближе 60 мм к грани блока и стене:
  // труба из канала поднимается к кровле прямо, без колен. Котельная — у восточного края блока, зонт — посередине, резерв кухни — у стены
  const blk = (() => {
    const xs = rf.rafters.map(r => r.x).sort((a, b) => a - b), hb = ROOF.raft.b / 2, lo0 = c.Lp + 140, hi0 = c.VB - 140, o = [];
    for (let i = 0; i < xs.length - 1; i++) { const lo = Math.max(xs[i] + hb + 110, lo0), hi = Math.min(xs[i + 1] - hb - 110, hi0); if (hi >= lo) o.push([lo, hi, (xs[i] + xs[i + 1]) / 2]); }
    const at = (w, v) => Math.round(Math.max(w[0], Math.min(w[1], v)));
    const x = o.length >= 3 ? [at(o[0], o[0][2]), at(o[1], o[1][2]), at(o[2], hi0)] : [lo0, (lo0 + hi0) / 2, hi0].map(Math.round);
    return { x: { k: x[0], h: x[1], b: x[2] }, y: (c.BTp + c.VBB) / 2, d: 160, x0: c.Lp, x1: c.VB, y0: c.BTp, y1: c.VBB };
  })();
  ducts.push([[cx(hob), c.BTm - 130], [blk.x.h, c.BTm - 130], [blk.x.h, c.BTp + 120]]);
  // котельная: решётка канала вентблока под потолком, правее котла; воздух приходит из прихожей под дверью (своя
  // естественная вытяжка — рекуператор её не трогает; канал кухни в вентблоке — резервный, закрыт заслонкой)
  V('out', blk.x.b, c.VBB, exh.boiler, 'boiler', { dir: [0, -1] });
  // печь-камин: свой канал наружного воздуха Ø100 с заслонкой — печь не тянет воздух из дома и не спорит с вытяжкой
  V('stoveAir', heat.stove.air.x, c.Tp, null, 'kitchen', { dir: [0, 1], d: heat.stove.air.d });
  // воздуховоды по чердаку (план, мм): k — с улицы / на улицу (холодные), приток, вытяжка
  const duk = ['hood'];
  const DU = (k, pts) => { ducts.push(pts); duk.push(k); };
  const yMs = r2b.y1 - 500;                                               // магистраль притока — над комнатами №2 и №3
  DU('out', [[gx, MVHR.gIn], [uO[0], MVHR.gIn], uO]);
  DU('out', [uE, [uE[0], MVHR.gOut], [gx, MVHR.gOut]]);
  DU('sup', [uS, [uS[0], yMs], [dS2[0], yMs], dS2]);
  DU('sup', [[uS[0], yMs], [dS3[0], yMs], dS3]);
  DU('sup', [[dS2[0], yMs], [c.XWp + 300, yMs], [c.XWp + 300, kY[0]], [c.XWm, kY[0]]]);
  DU('sup', [[c.XWp + 300, kY[0]], [c.XWp + 300, kY[1]], [c.XWm, kY[1]]]);
  // в комнату №1 — от того же патрубка притока: между патрубками установки на восток и вдоль комнаты
  const xS1 = bayX(r1b.x0 + 300, 125);
  DU('sup', [uS, [uS[0], uY], [xS1, uY], [xS1, dS1[1]], dS1]);
  // вытяжка обходит установку с юга, за лежнем, — в стороне от патрубка выброса, который поднимается сквозь её ярус
  const yX = rf.lezh ? rf.lezh.y1 + 85 : uXp[1] + 190;
  DU('ext', [f2, f1, [f1[0], yX], [uXp[0] + 150, yX], [uXp[0] + 150, uXp[1]], uXp]);   // санузлы и кухня приходят к патрубку порознь: в каждой трубе свой расход
  const yKb = (c.BTp + c.VBB) / 2 + 250;                                  // кухня: через стенку свода в чердак котельной
  const xK = c.XWp + 575;                                                // в стороне от притока вдоль стены кухни
  DU('ext', [[kX, c.BTm], [kX, yKb], [xK, yKb], [xK, yX], [uXp[0], yX], uXp]);
  // трассы в объёме: ярус своей сети; приток через лежень — вверх, поверх и вниз; стояки сквозь потолок
  const lz = rf.lezh, dOf = k => (k === 'out' ? 160 : 125);
  const runs = [], risers = [];
  ducts.forEach((pts, i) => {
    const k = duk[i]; if (k === 'hood') return;
    const z = lev[k], o = [];
    for (let j = 0; j < pts.length; j++) {
      const p = pts[j];
      if (j && k === 'sup' && lz) {
        const a = pts[j - 1], lo = lz.y0 - 100, hi = lz.y1 + 100;
        if (a[0] === p[0] && a[0] > lz.x0 && a[0] < lz.x1 && Math.min(a[1], p[1]) < lz.y0 && Math.max(a[1], p[1]) > lz.y1) {
          const [ya, yb2] = a[1] < p[1] ? [lo, hi] : [hi, lo];
          o.push([a[0], ya, z], [a[0], ya, lev.ext], [a[0], yb2, lev.ext], [a[0], yb2, z]);
        }
      }
      o.push([p[0], p[1], z]);
    }
    runs.push({ k, d: dOf(k), pts: o.filter((q, n) => !n || q.some((v, m) => Math.abs(v - o[n - 1][m]) > 0.5)) });
  });
  for (const [pk, k] of [['o', 'out'], ['e', 'out'], ['s', 'sup'], ['x', 'ext']]) { const p = { o: uO, e: uE, s: uS, x: uXp }[pk]; risers.push({ k, d: dOf(k), x: p[0], y: p[1], z0: unit.z1, z1: lev[k], port: pk }); }
  for (const p of vp) if (p.kind === 'sup' || p.kind === 'ext') risers.push({ k: p.kind, d: 125, x: p.x, y: p.y, z0: zC, z1: lev[p.kind] });
  for (const p of vp) if (p.kind === 'gIn' || p.kind === 'gOut') risers.push({ k: 'out', d: 160, x: gx, y: p.y, z0: Math.min(p.z, lev.out), z1: Math.max(p.z, lev.out), gable: true });
  const toR1 = exh.bath2 - sup.room1;                                       // сколько воздуха идёт из холла в комнату №1
  const pk = opn('XW', 'проём кухня — холл');
  flows.push({ x: mid(d3), y: (c.Bm + c.Bp) / 2, dir: [0, 1], q: sup.room2 });
  flows.push({ x: mid(d4), y: (c.Bm + c.Bp) / 2, dir: [0, 1], q: sup.room3 });
  flows.push({ x: mid(d5), y: (c.LWm + c.LWp) / 2, dir: [0, 1], q: exh.bath1 });
  flows.push({ x: mid(d6), y: (c.LWm + c.LWp) / 2, dir: [0, toR1 >= 0 ? 1 : -1], q: Math.abs(toR1) });
  flows.push({ x: (c.RLm + c.RLp) / 2, y: mid(d7), dir: [-1, 0], q: exh.bath2 });
  flows.push({ x: mid(pE), y: (c.LWm + c.LWp) / 2, dir: [0, 1], q: exh.boiler });
  flows.push({ x: (c.XWm + c.XWp) / 2, y: mid(d2), dir: [-1, 0], q: exh.boiler });
  const toK = sup.room2 + sup.room3 - exh.bath1 - toR1 - exh.boiler;
  flows.push({ x: (c.XWm + c.XWp) / 2, y: mid(pk), dir: [toK >= 0 ? -1 : 1, 0], q: Math.abs(toK) });
  const vent = { sup, exh, chimney: heat.stove.chim, stoveAir: heat.stove.air, points: vp, ducts, duk, lev, runs, risers, block: blk, unit, mvhr: MVHR, tSup, flows: flows.filter(f => f.q > 0),
    supSum: sum(Object.values(sup)), exhSum: exh.kitchen + exh.bath1 + exh.bath2 + exh.boiler,
    vol: Object.fromEntries(['kitchen', 'room1', 'room2', 'room3', 'bath1', 'bath2', 'boiler'].map(k => [k, vol(k)])) };

  // фановая труба: выход над кровлей — не ближе 4 м по горизонтали от открываемых окон и балконов (СП 30.13330.2020,
  // п. 18.18); все окна считаем открываемыми, расстояние — до проёма в плоскости фасада. Над стояком в углу санузла до
  // окна санузла ~2,2 м, поэтому в чердаке труба уходит отводами 45° к коньку — в ближайшее к стояку место, где до
  // всех окон не меньше 4 м с запасом 150, и не ближе 160 мм к коньковому прогону
  const fanOut = (() => {
    const wins = walls.filter(w => w.outer).flatMap(w => w.openings.filter(o => o.kind === 'win').map(o => ({ id: o.id, wall: w.id, a: o.a, b: o.b })));
    const near = (x, y) => wins.map(o => {
      if (o.wall === 'N' || o.wall === 'S') { const dx = x < o.a ? o.a - x : x > o.b ? x - o.b : 0; return { id: o.id, d: Math.hypot(dx, y - (o.wall === 'N' ? 0 : H)) }; }
      const dy = y < o.a ? o.a - y : y > o.b ? y - o.b : 0; return { id: o.id, d: Math.hypot(x - (o.wall === 'W' ? 0 : W), dy) };
    }).reduce((m, q) => (q.d < m.d ? q : m), { id: null, d: Infinity });
    const x = utils.riser.x, y0 = utils.riser.y, clr = ROOF.purE.b / 2 + 55 + 30, need = 4000 + 150;
    const at0 = near(x, y0);
    if (at0.d >= need) return { y: y0, d: at0.d, id: at0.id, ok: true, run: null, dRiser: 0 };
    let best = null, far = null;
    for (let y = 600; y <= H - 600; y += 10) {
      if (Math.abs(y - rf.yR) < clr) continue;
      const q = near(x, y);
      if (!far || q.d > far.d) far = Object.assign({ y }, q);
      if (q.d >= need && (!best || Math.abs(y - y0) < Math.abs(best.y - y0))) best = Object.assign({ y }, q);
    }
    const r = best || far;
    return { y: r.y, d: r.d, id: r.id, ok: r.d >= 4000, run: [[x, y0], [x, r.y]], dRiser: Math.abs(r.y - y0) };
  })();
  // проходы через кровлю: дымоход, вентвыходы над вентблоком котельной (три канала), санузлы, фановая труба
  // три выхода — прямо над каналами вентблока (vent.block): каждый в своём просвете между стропилами
  const vbx = [vent.block.x.k, vent.block.x.h, vent.block.x.b], vby = vent.block.y;
  roofPens(rf, { chim: heat.stove.chim, vents: [
    { id: 'vk', name: 'Резервный канал кухни', x: vbx[0], y: vby, d: 160, fixed: true, note: 'канал вентблока, закрыт заслонкой: на случай отключения рекуператора' },
    { id: 'vh', name: 'Зонт над плитой', x: vbx[1], y: vby, d: 160, fixed: true, note: 'свой канал вентблока' },
    { id: 'vb', name: 'Вытяжка котельной', x: vbx[2], y: vby, d: 160, fixed: true, note: 'канал вентблока' },
    { id: 'fan', name: 'Фановая труба стояка', x: utils.riser.x, y: fanOut.y, d: 110, note: 'выше ската на 0,5 м (СП 30.13330.2020, п. 18.18 — не меньше 0,2), от окон — не ближе 4 м', ex: { run: fanOut.run, win: fanOut.d, winId: fanOut.id, ok: fanOut.ok, dRiser: fanOut.dRiser } }] });
  rf.calc = { prof: roofCalc(rf, COVERS.prof) };
  rf.mat = { prof: roofMaterials(rf, COVERS.prof) };

  const elec = elecFbs({ c, W, H, fur, opn, win, rm, utils, f1, f2, furniture, heat });
  const smart = smartFbs({ c, W, H, fur, opn, rm, heat, elec });
  const site = siteFbs({ c, W, H, utils });
  const est = estimateFbs({ W, H, T, walls, rf });

  // ---------- проходы через ленты ФБС ----------
  const o = FBS.outer, cr = FBS.cross, lg = FBS.long, sS = H - o, lgC = (lg.y0 + lg.y1) / 2;
  const nD2 = heat.cross.d2.length, yD2 = Math.round((Math.min(...heat.cross.d2) + Math.max(...heat.cross.d2)) / 2);
  const th = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const sleeves = [
    { id: 'К1', net: 'k', name: 'Выпуск канализации', kind: 'gravity', exit: true, x: utils.riser.x, y: H - o / 2,
      pipe: 'Ø110', pd: 110, d: 160, level: lv.E, strip: 'южная', where: `${th(W - utils.riser.x)} от юго-восточного угла`,
      seg: [[utils.riser.x, H - o], [utils.riser.x, H]] },
    { id: 'К2', net: 'k', name: 'Лежак через поперечную ленту', kind: 'gravity', x: crossX, y: yk, pipe: 'Ø110', pd: 110, d: 160,
      level: lv.levelAt([crossX, yk]), strip: 'поперечная', where: `${th(sS - yk)} от южной ленты`, run: crossX - xj,
      seg: [[cr.x0, yk], [cr.x1, yk]], dim: [[crossX, sS], [crossX, yk]] },
    { id: 'В1', net: 'w', name: 'Ввод воды', kind: 'ground', exit: true, x: UTIL.waterX, y: H - o / 2, pipe: 'ПНД 32', pd: 32, d: 110,
      depth: SITE.waterDepth, strip: 'южная', where: `${th(UTIL.waterX)} от юго-западного угла`, seg: [[UTIL.waterX, H - o], [UTIL.waterX, H]] },
    { id: 'Э1', net: 'e', name: 'Кабель', kind: 'ground', exit: true, x: UTIL.cableX, y: H - o / 2, pipe: 'кабель в трубе ПНД 63 насквозь', pd: 63, d: 63,
      noSleeve: true, depth: SITE.cableDepth, center: true, strip: 'южная', where: `${th(UTIL.cableX)} от юго-западного угла`, seg: [[UTIL.cableX, H - o], [UTIL.cableX, H]] },
    { id: 'В2', net: 'w', name: 'Магистраль к коллектору санузлов через поперечную ленту', kind: 'pressure', x: crossX, y: yT, pipe: '2 × PEX 25 в гофре 32: холодная и горячая', pd: 32, d: 110,
      strip: 'поперечная', where: `${th(sS - yT)} от южной ленты`, seg: [[cr.x0, yT], [cr.x1, yT]], dim: [[crossX, sS], [crossX, yT]] },
    { id: 'О1', net: 'h', name: `Отопление через поперечную ленту: ${trub(nD2)} в двери котельной`, kind: 'pressure', screed: true, x: crossX, y: yD2,
      pipe: `${trub(nD2)} PE-Xa 16`, pd: 16, d: 34, n: nD2, band: Math.round(Math.max(...heat.cross.d2) - Math.min(...heat.cross.d2) + 34),
      door: 'дверной проём котельной', strip: 'поперечная', where: `${th(sS - yD2)} от южной ленты, в двери котельной`,
      seg: [[cr.x0, yD2], [cr.x1, yD2]], dim: [[crossX, sS], [crossX, yD2]], xs: heat.cross.d2 }
  ];
  // через продольную ленту трубы идут только в дверных проёмах: из прихожей в холл и в комнату №1;
  // трубы лежат в стяжке над поясом — для этого над поясом нужно не меньше 80 мм пола
  const hx = [['О2', 'проём из прихожей в холл', heat.cross.passX, 'трубы комнат №1, №2 и №3'], ['О3', 'дверной проём комнаты №1', heat.cross.d6, 'комната №1']];
  for (const [id, door, xs, what] of hx) {
    const xc = (Math.min(...xs) + Math.max(...xs)) / 2, n = xs.length;
    sleeves.push({ id, net: 'h', name: `Отопление через продольную ленту: ${what}`, kind: 'pressure', screed: true, x: xc, y: lgC,
      pipe: `${trub(n)} PE-Xa 16`, pd: 16, d: 34, n, band: Math.round(Math.max(...xs) - Math.min(...xs) + 34), door, strip: 'продольная',
      where: `${th(xc - cr.x1)} от поперечной ленты, ${door}`, seg: [[xc, lg.y0], [xc, lg.y1]], dim: [[cr.x1, lgC], [xc, lgC]], xs });
  }
  return { heat, vent, elec, smart, site, est, sleeves, roof: rf };
}

/* Электрика: розетки, свет, выключатели и выделенные линии по помещениям.
   k: s — розетка, s2 — двойная, ws — влагозащищённая, a — розетка под прибор, out — кабельный вывод, ac — кондиционер,
   L — вывод под светильник на потолке, lw — на стене (бра, подсветка), fan — вентилятор, sw — выключатель,
   wl — уличный светильник, gen — ввод от генератора, lv — слаботочный щит. h — высота, мм */
function elecFbs(S) {
  const { c, W, H, fur, opn, win, rm, utils, f1, f2, furniture, heat } = S;
  const cx = f => (f.x0 + f.x1) / 2, cy = f => (f.y0 + f.y1) / 2, mid = o => (o.a + o.b) / 2;
  const ctr = id => rm(id).centroid;
  const E = [];
  // g — ключ группы, номер присваивается в конце (группы без нагрузки не попадают в щит)
  const D = (k, x, y, face, g, h, room, note) => E.push({ k, x, y, face, g, h, room, note: note || '' });
  const hob = fur('hob'), fr = fur('fridge'), dw = fur('dw'), tbl = fur('table'), sofa = fur('sofa'), st = fur('stove');
  const ok7 = win('ОК-07'), ok6 = win('ОК-06'), ok5 = win('ОК-05'), ok4 = win('ОК-04'), ok3 = win('ОК-03'), ok1 = win('ОК-01');
  const d1 = opn('S', 'Д-1'), d2 = opn('XW', 'Д-2'), d3 = opn('Bw', 'Д-3'), d4 = opn('Bw', 'Д-4'), d5 = opn('LW', 'Д-5');
  const d6 = opn('LW', 'Д-6'), d7 = opn('P1low', 'Д-7'), dW = opn('LW', 'проём'), pK = opn('XW', 'проём кухня — холл');
  const pE = opn('LW', 'проём прихожая — холл');
  const n = k => fur('night', k), c1 = ctr('room1'), c2 = ctr('room2'), c3 = ctr('room3');
  const entryC = mid(d1);
  const um = heat.ufh.man;
  // кухня-гостиная; у печи розеток нет, ёлка — в северо-восточном углу, подальше от печи
  D('s2', c.Lp, (ok7.b + c.BTm) / 2, 'E', 'top', 1100, 'kitchen', 'над столешницей');
  D('s2', hob.x0 - 350, c.BTm, 'N', 'top', 1100, 'kitchen', 'над столешницей');
  D('s2', hob.x1 + 350, c.BTm, 'N', 'top', 1100, 'kitchen', 'над столешницей');
  D('s2', fr.x0 - 300, c.BTm, 'N', 'top', 1100, 'kitchen', 'над столешницей');
  // вывод варочной и розетка духовки — в соседних шкафах, в 150 мм от их стенки: за встроенной духовкой к ним не подобраться
  D('out', hob.x0 - 150, c.BTm, 'N', 'hob', 600, 'kitchen', 'варочная панель — в соседнем шкафу');
  D('a', hob.x1 + 150, c.BTm, 'N', 'oven', 600, 'kitchen', 'духовой шкаф — в соседнем шкафу');
  D('a', c.Lp, dw.y1 + 120, 'E', 'dw', 300, 'kitchen', 'посудомоечная');
  D('a', cx(fr), c.BTm, 'N', 'fridge', 300, 'kitchen', 'холодильник');
  D('a', cx(hob), c.BTm, 'N', 'fridge', 2200, 'kitchen', 'вытяжка');
  D('s2', c.Lp, cy(sofa), 'E', 'liv', 300, 'kitchen', 'телевизор');
  D('s', c.XWm - 250, c.Tp, 'S', 'liv', 300, 'kitchen', 'под ёлку');
  D('s2', c.XWm, sofa.y1 + 200, 'W', 'liv', 300, 'kitchen', 'у дивана');
  D('s', c.XWm, sofa.y0 - 200, 'W', 'liv', 300, 'kitchen', 'у дивана');
  D('L', cx(tbl), cy(tbl), null, 'L1', 0, 'kitchen', 'над столом');
  D('L', (c.Lp + c.XWm) / 2 + 300, cy(sofa), null, 'L1', 0, 'kitchen', 'гостиная');
  D('L', (c.Lp + 600 + fr.x0) / 2, c.BTm - 1100, null, 'L1', 0, 'kitchen', 'кухня');
  D('lw', (c.Lp + 600 + fr.x0) / 2, c.BTm, 'N', 'L1', 1450, 'kitchen', 'подсветка столешницы');
  D('sw', c.XWm, pK.a - 150, 'W', 'L1', 900, 'kitchen', 'кухня-гостиная');
  D('ac', ok6.b - 450, c.Tp, 'S', 'ac', 2300, 'kitchen', 'кондиционер');
  // холл и прихожая; кондиционер холла — на торцевой стене у гардероба, дует вдоль коридора к спальням
  const hx0 = c.XWp, hx1 = c.WLm, hy = (c.Bp + c.LWm) / 2;
  D('L', hx0 + (hx1 - hx0) / 3, hy, null, 'L1', 0, 'hall');
  D('L', hx0 + (hx1 - hx0) * 2 / 3, hy, null, 'L1', 0, 'hall');
  D('ac', c.WLm, hy, 'W', 'ac', 2300, 'hall', 'кондиционер');
  D('sw', pE.b + 150, c.LWp, 'S', 'L1', 900, 'entry', 'свет холла');
  D('s', c.XWp + 450, c.Bp, 'S', 'misc', 200, 'hall', 'база робота-пылесоса');
  const ec = ctr('entry');
  D('L', ec[0], ec[1], null, 'L1', 0, 'entry');
  D('sw', d1.b + 150, c.Bo, 'N', 'L1', 900, 'entry', 'прихожая и уличный свет');
  D('sw', d1.b + 280, c.Bo, 'N', 'xmas', 900, 'entry', 'гирлянды');
  D('s', c.XWp, d2.a - 400, 'E', 'misc', 300, 'entry');
  D('a', c.BATHm, (c.LWp + c.BMp) / 2, 'W', 'misc', 1500, 'entry', 'видеодомофон');
  D('sw', c.XWp, d2.a - 150, 'E', 'L3', 900, 'entry', 'свет котельной');
  // улица: свет по фасадам, розетки для работ, гирлянды, ввод от генератора
  D('wl', d1.a - 400, H, 'S', 'outL', 2000, 'out', 'свет у входа');
  D('wl', ok3.b + 400, H, 'S', 'outL', 2200, 'out', 'фасад');
  D('wl', W, (c.LWm + c.LWp) / 2, 'E', 'outL', 2200, 'out', 'фасад');
  D('wl', (ok5.b + ok4.a) / 2, 0, 'N', 'outL', 2200, 'out', 'фасад');
  D('wl', 0, (c.BTp + c.Bo) / 2, 'W', 'outL', 2200, 'out', 'фасад у котельной');
  D('ws', d1.b + 600, H, 'S', 'outS', 400, 'out', 'у крыльца');
  D('ws', 0, (c.Tp + c.BTm) / 2, 'W', 'outS', 500, 'out', 'фасад, для работ');
  D('ws', c.XWm + 125, 0, 'N', 'outS', 500, 'out', 'фасад, для работ');
  D('ws', W, (c.LWp + c.Bo) / 2, 'E', 'outS', 500, 'out', 'фасад, для работ');
  D('ws', entryC - 1600, H, 'S', 'xmas', 2600, 'out', 'гирлянда, под карнизом');
  D('ws', entryC + 1600, H, 'S', 'xmas', 2600, 'out', 'гирлянда, под карнизом');
  if (ELV.gen) D('gen', ok1.b + 650, H, 'S', null, 600, 'out', 'ввод от генератора');
  D('out', utils.riser.x + 400, H, 'S', 'bio', 400, 'out', 'кабель к станции биоочистки — в земле, в трубе ПНД');
  // котельная: котёл, водонагреватель, машины, коллектор тёплого пола, осушитель, щиты
  const bc = ctr('boiler'), wm = fur('washer'), dm = fur('dryer'), ek = heat.ek, wh = fur('heater');
  D('L', bc[0], bc[1], null, 'L3', 0, 'boiler');
  D('a', wm.x1 + 200, c.BTp, 'S', 'wash', 1100, 'boiler', 'стиральная — справа от колонны');
  D('a', wm.x1 + 300, c.BTp, 'S', 'dry', 1100, 'boiler', 'сушильная — справа от колонны');
  // ред. 89: вывод кабеля — под котлом, по его оси: правее котла — зона канала вытяжки, там в блок не сверлят
  D('out', (ek.x0 + ek.x1) / 2, c.VBB, 'S', 'ek', 800, 'boiler', `электрокотёл ${heat.ekKW} кВт — вывод под котлом`);
  D('a', cx(wh), c.VBB, 'S', 'dhw', 1600, 'boiler', 'водонагреватель, через таймер: греет ночью и днём, не в вечерний пик');
  D('a', um.x1 - 120, c.BTp, 'S', 'misc', 1300, 'boiler', 'контроллер тёплого пола над шкафом коллектора: сервоприводы всех петель');
  D('s', c.XWm, c.Bo - 150, 'W', 'misc', 600, 'boiler', 'осушитель, слив в трап');
  D('lv', c.XWm - 400, c.Bo, 'N', 'lv', 1500, 'boiler', 'слаботочный щит');
  // электроконвекторы — розетка сбоку от прибора на высоте 200 мм; полотенцесушители — скрытый вывод
  for (const v of heat.convs) {
    const g = v.room === 'boiler' ? 'convB' : ['kitchen', 'entry'].includes(v.room) ? 'convK' : 'conv';
    if (v.face === 'E') { D('a', c.XWp, v.y1 + 120, 'E', g, 200, v.room, `конвектор ${v.id} ${v.w} Вт`); continue; }
    const x = v.x1 + 120, wall = v.face === 'S' ? c.Tp : c.Bo;
    D('a', x, wall, v.face, g, 200, v.room, `конвектор ${v.id} ${v.w} Вт`);
  }
  for (const t of heat.towels) {
    if (t.face === 'W') D('out', c.RLm, t.y1 + 120, 'W', 'towel', 600, t.room, `полотенцесушитель ${t.id} ${t.w} Вт`);
    else D('out', t.x1 + 120, c.Bo, 'N', 'towel', 600, t.room, `полотенцесушитель ${t.id} ${t.w} Вт`);
  }
  // комната №2
  D('L', c2[0], c2[1], null, 'L2', 0, 'room2');
  D('sw', d3.a - 150, c.Bm, 'N', 'L2', 900, 'room2');
  for (const k of [2, 3]) {
    D('s2', c.XWp, cy(n(k)), 'E', 'r2', 700, 'room2', 'у кровати');
    D('lw', c.XWp, cy(n(k)) + (cy(n(k)) < c2[1] ? 160 : -160), 'E', 'L2', 1400, 'room2', 'бра');
  }
  D('s', c.P3m, (c.Jm + c.Bm) / 2 + 400, 'W', 'r2', 300, 'room2');
  D('s', ok5.b + 300, c.Tp, 'S', 'r2', 300, 'room2');
  // комната №3
  D('L', c3[0], c3[1], null, 'L2', 0, 'room3');
  D('sw', d4.b + 150, c.Bm, 'N', 'L2', 900, 'room3');
  for (const k of [4, 5]) {
    D('s2', c.Rm, cy(n(k)), 'W', 'r3', 700, 'room3', 'у кровати');
    D('lw', c.Rm, cy(n(k)) + (cy(n(k)) < c3[1] ? 160 : -160), 'W', 'L2', 1400, 'room3', 'бра');
  }
  D('s2', c.P1p, cy(fur('desk')), 'E', 'r3', 800, 'room3', 'над столом');
  D('s', ok4.a - 300, c.Tp, 'S', 'r3', 300, 'room3');
  // комната №1 и гардероб
  D('L', c1[0], c1[1], null, 'L2', 0, 'room1');
  D('sw', d6.b + 150, c.LWp, 'S', 'L2', 900, 'room1');
  D('sw', dW.a - 150, c.LWp, 'S', 'L2', 900, 'room1', 'свет гардероба');
  D('sw', c.RLp, d7.a - 150, 'E', 'L3', 900, 'room1', 'свет санузла');
  for (const k of [0, 1]) {
    D('s2', c.Rm, cy(n(k)), 'W', 'r1', 700, 'room1', 'у кровати');
    D('lw', c.Rm, cy(n(k)) + (cy(n(k)) < c1[1] ? 160 : -160), 'W', 'L2', 1400, 'room1', 'бра');
  }
  D('s2', c.RLp, cy(fur('dresser')), 'E', 'r1', 1000, 'room1', 'над комодом');
  D('s', ok3.a - 300, c.Bo, 'N', 'r1', 300, 'room1');
  const wc = ctr('wardrobe');
  D('L', wc[0], wc[1], null, 'L2', 0, 'wardrobe');
  // санузлы: розетки в зоне 3 (не ближе 0,6 м от ванны и душа), IP44
  const b1 = ctr('bath1'), b2 = ctr('bath2'), v1 = fur('vanity', 0), v2 = fur('vanity', 1);
  D('L', b1[0], b1[1], null, 'L3', 0, 'bath1');
  D('lw', c.BATHp, cy(v1), 'E', 'L3', 2000, 'bath1', 'над зеркалом');
  D('sw', d5.a - 150, c.LWm, 'N', 'L3', 900, 'hall', 'свет ванной');
  D('ws', c.BATHp + 400, c.LWp, 'S', 'bath', 1000, 'bath1', 'у зеркала');
  D('L', b2[0], b2[1], null, 'L3', 0, 'bath2');
  D('lw', c.W2p, cy(v2), 'E', 'L3', 2000, 'bath2', 'над зеркалом');
  D('ws', c.W2p + 270, c.Bo, 'N', 'bath', 1000, 'bath2', 'у зеркала');
  // рекуператор: вывод под потолком у короба в холле (та же точка, что в вентиляции: c.RLm − 1100)
  D('out', c.RLm - 1100 + 700, c.LWm, 'N', 'mvhr', 2550, 'hall', 'рекуператор — вывод у короба под потолком');
  // ремонтный выключатель: двухполюсный, под коробом — обесточить установку перед заменой фильтров и обслуживанием
  D('sw', c.RLm - 1100 + 700, c.LWm, 'N', 'mvhr', 2250, 'hall', 'ремонтный выключатель рекуператора, двухполюсный 16 А');
  D('panel', utils.panel.x, utils.panel.y, 'W', null, 1200, 'boiler', 'щит');

  // кондиционеры: в кухне-гостиной — над окном, наружный блок под ним; в холле — на торцевой стене,
  // трасса через гардероб, наружный блок на восточном фасаде
  const acUnits = E.filter(d => d.k === 'ac').map(d => {
    if (d.face === 'W') return { room: d.room, route: [[d.x, d.y], [W, d.y]],
      ind: { x0: d.x - 210, x1: d.x, y0: d.y - 400, y1: d.y + 400, face: 'W' }, outd: { x0: W + 60, x1: W + 360, y0: d.y - 400, y1: d.y + 400, face: 'E' } };
    const north = d.face === 'S';
    const ind = north ? { x0: d.x - 400, x1: d.x + 400, y0: c.Tp, y1: c.Tp + 210, face: 'S' } : { x0: d.x - 400, x1: d.x + 400, y0: c.Bo - 210, y1: c.Bo, face: 'N' };
    const outd = north ? { x0: d.x - 400, x1: d.x + 400, y0: -360, y1: -60, face: 'N' } : { x0: d.x - 400, x1: d.x + 400, y0: H + 60, y1: H + 360, face: 'S' };
    return { room: d.room, ind, outd };
  });
  for (const u of acUnits) furniture.push(Object.assign({ t: 'acin', cat: 's' }, u.ind), Object.assign({ t: 'acout', cat: 's', outside: true }, u.outd));

  // группы щита: p — установленная мощность, кВт; res — резервная шина (питается и от генератора)
  const kw = list => sum(list.map(v => v.w)) / 1000;
  const isK = v => ['kitchen', 'entry'].includes(v.room);
  const convBed = heat.convs.filter(v => v.room !== 'boiler' && !isK(v)), convBo = heat.convs.filter(v => v.room === 'boiler'), convK = heat.convs.filter(isK);
  const ekA = heat.ekKW * 1000 / (Math.sqrt(3) * 400), ekBig = ekA > 13;
  const GS = [
    { key: 'L1', name: 'Свет: кухня-гостиная, холл, прихожая, подсветка кухни', cable: '3×1,5', prot: 'дифавтомат B10, 30 мА', p: 0.5, res: true },
    { key: 'L2', name: 'Свет: комнаты №1–3, гардероб, бра', cable: '3×1,5', prot: 'дифавтомат B10, 30 мА', p: 0.4, res: true },
    { key: 'L3', name: 'Свет и зеркала санузлов, свет котельной', cable: '3×1,5', prot: 'дифавтомат B10, 30 мА', p: 0.3, res: true },
    { key: 'top', name: 'Розетки над столешницей', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 3.5 },
    { key: 'hob', name: 'Варочная панель, на две фазы', cable: '5×2,5', prot: 'автомат C20 2P + УЗО 4P 40 А, 30 мА', p: 7.4, two: true },
    { key: 'oven', name: 'Духовой шкаф', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 3.5 },
    { key: 'dw', name: 'Посудомоечная машина', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 2.2 },
    { key: 'fridge', name: 'Холодильник и вытяжка', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 0.5, res: true },
    { key: 'liv', name: 'Розетки гостиной: телевизор, ёлка, у дивана', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 2.0 },
    { key: 'r1', name: 'Розетки комнаты №1', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 1.5 },
    { key: 'r2', name: 'Розетки комнаты №2', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 1.5 },
    { key: 'r3', name: 'Розетки комнаты №3', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 1.5 },
    { key: 'bath', name: 'Розетки санузлов, IP44', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 2.0 },
    { key: 'wash', name: 'Стиральная машина', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 2.3 },
    { key: 'dry', name: 'Сушильная машина', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 2.5 },
    { key: 'ek', name: `Электрокотёл ${heat.ekKW} кВт, три фазы — через реле приоритета: при перегрузе ввода котёл отключается первым`,
      cable: ekBig ? '5×4' : '5×2,5', prot: `автомат ${ekBig ? 'C25' : 'C16'} 3P + УЗО 4P ${ekBig ? 40 : 25} А, 30 мА`, p: heat.ekKW, three: true },
    { key: 'dhw', name: `Водонагреватель ${heat.dhw.litres} л — через таймер: ночью и днём ${heat.dhw.win.day[0]}–${heat.dhw.win.day[1]} — не в вечерний пик ввода`, cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: heat.dhw.kw },
    { key: 'conv', name: `Конвекторы спален: добавка к полу в мороз${ELV.gen ? ', при отключении — от генератора' : ''}`, cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: kw(convBed), res: true },
    { key: 'convB', name: 'Конвектор котельной: не даёт замёрзнуть котлу и трубам', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: kw(convBo), res: true },
    { key: 'convK', name: 'Конвекторы кухни-гостиной и прихожей: добавка к полу в мороз', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: kw(convK) },
    { key: 'towel', name: 'Электрополотенцесушители', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: kw(heat.towels) },
    { key: 'ac', name: 'Кондиционеры: кухня-гостиная и холл — только охлаждение', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 1.6 },
    { key: 'outL', name: 'Уличный свет: вход и фасады, через фотореле', cable: '3×1,5', prot: 'дифавтомат B10, 30 мА', p: 0.3, res: true },
    { key: 'mvhr', name: `Рекуператор: вентиляторы и электропреднагрев ${String(MVHR.pre).replace('.', ',')} кВт; у установки — ремонтный выключатель`, cable: '3×1,5', prot: 'дифавтомат C10, 30 мА', p: MVHR.pre + MVHR.fan, res: true },
    { key: 'bio', name: 'Станция биоочистки: компрессор и насос сброса', cable: '3×1,5', prot: 'дифавтомат C10, 30 мА', p: 0.4, res: true },
    { key: 'outS', name: 'Уличные розетки IP54: у крыльца и на фасадах для работ', cable: '3×4', prot: 'дифавтомат C16, 30 мА', p: 2.0 },   // 3×4: линия длинная, ΔU при перекосе ввода
    { key: 'xmas', name: 'Гирлянды: розетки под карнизом, включение из прихожей', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 0.5 },
    { key: 'lv', name: 'Слаботочный щит: роутер, камеры по PoE, домофон, умный дом', cable: '3×1,5', prot: 'дифавтомат C10, 30 мА', p: 0.4, res: true },
    { key: 'misc', name: 'Розетки: робот-пылесос, домофон, прихожая, осушитель, контроллеры тёплого пола', cable: '3×2,5', prot: 'дифавтомат C16, 30 мА', p: 1.0, res: true }
  ];
  if (!ELV.gen) for (const g of GS) delete g.res;
  const G = GS.filter(g => g.p > 0 || E.some(d => d.g === g.key));
  G.forEach((g, i) => { g.n = i + 1; });
  const num = Object.fromEntries(G.map(g => [g.key, g.n]));
  for (const d of E) d.g = d.g ? num[d.g] || 0 : 0;
  // фазы: всё, что питается от генератора, — на L1 (через перекидной рубильник), варочная — на L2 и L3,
  // котёл — на три фазы; остальное сначала по очереди на L2 и L3, потом раскладывается по тяжёлым часам
  const ph = { L1: 0, L2: 0, L3: 0 };
  for (const g of G.filter(q => q.res)) { g.phase = 'L1'; ph.L1 += g.p; }
  for (const g of G.filter(q => q.two)) { g.phase = 'L2+L3'; ph.L2 += g.p / 2; ph.L3 += g.p / 2; }
  for (const g of G.filter(q => q.three)) { g.phase = 'L1+L2+L3'; for (const k of Object.keys(ph)) ph[k] += g.p / 3; }
  for (const g of G.filter(q => !q.two && !q.res && !q.three).sort((a, b) => b.p - a.p)) {
    const k = ['L2', 'L3'].sort((a, b) => ph[a] - ph[b])[0];
    g.phase = k; ph[k] += g.p;
  }
  for (const g of G) {
    const list = E.filter(d => d.g === g.n);
    g.sock = sum(list.map(d => (d.k === 's2' ? 2 : ['s', 'ws'].includes(d.k) ? 1 : 0)));
    g.appl = list.filter(d => ['a', 'out', 'ac', 'lv'].includes(d.k)).length;
    g.lights = list.filter(d => ['L', 'lw', 'wl'].includes(d.k)).length;
    g.fans = list.filter(d => d.k === 'fan').length;
    g.points = g.sock + g.appl + g.lights + g.fans;
  }
  // сколько берёт дом в самые тяжёлые часы: ввод 15 кВт (три фазы по 25 А), генератор 5 кВт на резервную шину.
  // Конвекторы и полотенцесушители — по установленной мощности: термостат включает прибор на полную, а после
  // проветривания или ночного снижения в мороз включаются все сразу; средняя доля работы для пиков не годится
  const convW = kw([...convBed, ...convBo]), convWK = kw(convK), towW = kw(heat.towels);
  // третье поле — линия щита: по ней нагрузка раскладывается по фазам
  const scen = [
    { id: 'eve', name: 'Зимний вечер в мороз: ужин, конвекторы на полную', items: [['Свет (светодиоды)', 0.4, 'L1'], ['Холодильник', 0.2, 'fridge'], ['Варочная: две конфорки', 3.0, 'hob'],
      ['Духовой шкаф', 2.0, 'oven'], ['Чайник', 2.0, 'top'], ['Телевизор, интернет, зарядки', 0.3, 'liv'],
      ['Конвекторы спален и котельной', convW, 'conv'], ['Конвекторы кухни и прихожей', convWK, 'convK'], ['Полотенцесушители', towW, 'towel'], ['Рекуператор: преднагрев и вентиляторы', MVHR.pre + MVHR.fan, 'mvhr']] },
    { id: 'night', name: 'Ночь в мороз: котёл на полную, водонагреватель', items: [['Электрокотёл', heat.ekKW, 'ek'], ['Водонагреватель', heat.dhw.kw, 'dhw'],
      ['Конвекторы спален и котельной', convW, 'conv'], ['Конвекторы кухни и прихожей', convWK, 'convK'], ['Полотенцесушители', towW, 'towel'], ['Холодильник', 0.2, 'fridge'], ['Интернет, камеры', 0.1, 'lv'], ['Рекуператор: преднагрев и вентиляторы', MVHR.pre + MVHR.fan, 'mvhr']] },
    { id: 'wash', name: 'Стирка и сушка в мороз, днём — с догревом воды', items: [['Стиральная машина', 2.0, 'wash'], ['Сушильная машина', 2.5, 'dry'], ['Электрокотёл', heat.ekKW, 'ek'],
      ['Водонагреватель: дневной догрев', heat.dhw.kw, 'dhw'], ['Конвекторы спален и котельной', convW, 'conv'], ['Конвекторы кухни и прихожей', convWK, 'convK'], ['Полотенцесушители', towW, 'towel'], ['Свет', 0.3, 'L1'], ['Холодильник', 0.2, 'fridge'], ['Рекуператор: преднагрев и вентиляторы', MVHR.pre + MVHR.fan, 'mvhr']] },
    ...(ELV.gen ? [{ id: 'gen', name: 'Отключение света: генератор 5 кВт на резервную шину', items: [['Свет', 0.4, 'L1'], ['Холодильник (пуск до 1 кВт)', 0.2, 'fridge'],
      ['Интернет, камеры, умный дом', 0.1, 'lv'], ['Конвекторы спален и котельной на полную', convW, 'conv'], ['Розетки: телефоны, телевизор', 0.3, 'misc'],
      ['Контроллеры тёплого пола', 0.05, 'misc'], ['Рекуператор: преднагрев и вентиляторы', MVHR.pre + MVHR.fan, 'mvhr']] }] : [])
  ];
  for (const s of scen) s.total = +sum(s.items.map(i => i[1])).toFixed(6);
  const eve = scen[0];
  // по фазам: ввод 25 А — 5,75 кВт на фазу; котёл трёхфазный, при перегрузе любой фазы реле приоритета снимает его первым
  const phLim = 25 * 230 / 1000, byKey = Object.fromEntries(G.map(g => [g.key, g]));
  const load = s => {
    const o = { L1: 0, L2: 0, L3: 0 };
    for (const [, v, k] of s.items) { if (k === 'ek') continue; const ps = byKey[k] ? byKey[k].phase.split('+') : ['L1']; for (const q of ps) o[q] += v / ps.length; }
    return o;
  };
  // фазы по тяжёлым часам: однофазные группы основной шины переставляются по L1–L3, пока самая нагруженная фаза
  // в каком-нибудь из часов становится легче (при равных — где фазы ровнее); котёл не считаем — реле снимает его первым
  const heavy = () => {
    let m = 0, q2 = 0;
    for (const s of scen.filter(q => q.id !== 'gen')) { const o = load(s); m = Math.max(m, o.L1, o.L2, o.L3); q2 += o.L1 ** 2 + o.L2 ** 2 + o.L3 ** 2;
      // ночью в мороз котёл обязан работать: на каждой фазе должно остаться место под его ТЭН (треть мощности),
      // иначе реле приоритета держит его выключенным всю ночь и пол остывает (ред. 85)
      if (s.id === 'night') { const over = Math.max(o.L1, o.L2, o.L3) + heat.ekKW / 3 - phLim; if (over > 1e-9) m += 100 + over; } }
    return m + q2 * 1e-5;
  };
  const movable = G.filter(q => !q.res && !q.two && !q.three);
  for (let it = 0; it < 60; it++) {
    let best = heavy(), mv = null;
    for (const g of movable) for (const k of ['L1', 'L2', 'L3']) {
      if (k === g.phase) continue;
      const old = g.phase; g.phase = k;
      const m = heavy(); if (m < best - 1e-9) { best = m; mv = [g, k]; }
      g.phase = old;
    }
    if (!mv) break;
    mv[0].phase = mv[1];
  }
  for (const k of Object.keys(ph)) ph[k] = 0;
  for (const g of G) { const ps = g.phase.split('+'); for (const q of ps) ph[q] += g.p / ps.length; }
  // котёл: три ТЭНа по трети мощности, по одному на фазу — ступени по ekKW / 3 (у 6 кВт — по 2 кВт; сверить с паспортом).
  // KA1 в схеме — реле приоритета с одним контактом: при перегрузе любой фазы (25 А) или всего ввода (15 кВт) оно
  // выключает котёл целиком. Это основной режим — вкл/выкл: котёл в этот час работает на полную, если влезает целиком,
  // иначе стоит (ekOn). Снимать ступени по одной одно реле не умеет — нужен котёл со входом ограничения мощности или
  // реле на каждую ступень; тогда в часы, где целиком не влезает, остаётся ekSteps ступеней — вариант, по паспорту.
  // Нагрузка дома без котла в этот час — base
  const INPUT = 15, ekStep = heat.ekKW / 3;
  for (const s of scen.filter(q => q.id !== 'gen')) {
    const o = load(s);
    s.ph = o; s.phMax = Math.max(o.L1, o.L2, o.L3); s.phOk = s.phMax <= phLim + 1e-9;
    s.base = +sum(s.items.filter(i => i[2] !== 'ek').map(i => i[1])).toFixed(6);
    const left = +(INPUT - s.base).toFixed(6), byPh = ['L1', 'L2', 'L3'].filter(k => phLim - o[k] >= ekStep - 1e-9).length, byTot = Math.floor(left / ekStep + 1e-9);
    s.ekSteps = Math.max(0, Math.min(3, byPh, byTot));
    s.ekLeft = s.ekSteps * ekStep; s.ekFull = s.ekSteps === 3;
    s.ekOn = s.ekFull; s.ekOnKW = s.ekOn ? heat.ekKW : 0;
    s.ekBy = byTot < byPh ? 'sum' : byPh < 3 ? 'phase' : null;
    s.left = left; s.phLeft = Object.fromEntries(['L1', 'L2', 'L3'].map(k => [k, phLim - o[k]]));
    // в часах, где котёл в списке, — столько, сколько он возьмёт в основном режиме вкл/выкл
    const ek = s.items.find(i => i[2] === 'ek');
    if (ek) ek[1] = s.ekOnKW;
    s.total = +sum(s.items.map(i => i[1])).toFixed(6);
    s.inOk = s.base <= INPUT + 1e-9;
  }
  const pInst = sum(G.map(g => g.p)), pRes = sum(G.filter(g => g.res).map(g => g.p));
  const count = k => E.filter(d => k.includes(d.k)).length;
  return { devices: E, groups: G, phases: ph, phLim, pInst, pRes, ek: heat.ekKW, ekA, input: 15, inputA: 25, acUnits, scen,
    gen: ELV.gen ? { kw: 5, groups: G.filter(g => g.res).map(g => g.n), load: scen.find(q => q.id === 'gen').total } : null,
    counts: { sockets: sum(E.map(d => (d.k === 's2' ? 2 : ['s', 'ws'].includes(d.k) ? 1 : 0))), appl: count(['a', 'out', 'ac', 'lv']),
      lights: count(['L', 'lw', 'wl']), outdoor: count(['wl']), switches: count(['sw']), fans: count(['fan']), ac: count(['ac']) } };
}

/* Умный дом и слабые токи: щит, Wi-Fi, интернет-розетки, камеры, домофон, датчики протечки и угарного газа,
   кран на вводе, дым, движение, термостаты и сервоприводы тёплого пола */
function smartFbs(S) {
  const { c, W, H, fur, opn, rm, heat, elec } = S;
  const cx = f => (f.x0 + f.x1) / 2, cy = f => (f.y0 + f.y1) / 2;
  const ctr = id => rm(id).centroid;
  const U = [];
  const A = (k, x, y, face, note, room) => U.push({ k, x, y, face, note, room });
  const d1 = opn('S', 'Д-1'), d3 = opn('Bw', 'Д-3'), d4 = opn('Bw', 'Д-4'), d5 = opn('LW', 'Д-5'), d6 = opn('LW', 'Д-6');
  const pK = opn('XW', 'проём кухня — холл');
  const lv = elec.devices.find(d => d.k === 'lv');
  A('lv', lv.x, lv.y, 'N', 'слаботочный щит: роутер, PoE-коммутатор, видеорегистратор, контроллер, ИБП', 'boiler');
  const hc = ctr('hall');
  A('ap', (c.Lp + c.XWm) / 2, (c.Tp + c.BTm) / 2 - 600, null, 'точка Wi-Fi на потолке', 'kitchen');
  A('ap', hc[0] + 900, hc[1], null, 'точка Wi-Fi на потолке', 'hall');
  A('lan', c.Lp, cy(fur('sofa')) + 320, 'E', 'интернет к телевизору', 'kitchen');
  A('lan', c.RLp, cy(fur('dresser')) + 320, 'E', 'интернет к телевизору', 'room1');
  A('lan', c.P1p, cy(fur('desk')) + 320, 'E', 'интернет к столу', 'room3');
  A('lan', c.P3m, (c.Jm + c.Bm) / 2 + 720, 'W', 'интернет', 'room2');
  A('cam', 0, 0, 'NW', 'камера', 'out');
  A('cam', W, 0, 'NE', 'камера', 'out');
  A('cam', W, H, 'SE', 'камера', 'out');
  A('cam', 0, H, 'SW', 'камера', 'out');
  A('door', d1.b + 250, H, 'S', 'вызывная панель с камерой', 'out');
  A('mon', c.BATHm, (c.LWp + c.BMp) / 2 - 250, 'W', 'монитор домофона', 'entry');
  // пульт рекуператора — на стене холла под установкой, между дверями санузла и комнаты №1, на 1,5 м
  A('mvc', c.RLm - 1100 + 700, c.LWm, 'N', 'пульт рекуператора: режимы, неделя, напоминание о фильтрах; кабель — к установке под потолком', 'hall');
  const sink = fur('sink'), dw = fur('dw'), wm = fur('washer'), dm = fur('dryer'), mf = fur('manifold'), tub = fur('tub'), sh = fur('shower');
  const um = heat.ufh.man, ek = heat.ek, wh = fur('heater'), st = heat.stove.f;
  A('leak', cx(sink), cy(sink), null, 'под мойкой', 'kitchen');
  A('leak', cx(dw), cy(dw), null, 'под посудомойкой', 'kitchen');
  A('leak', wm.x1 + 120, wm.y0 + 250, null, 'у стиральной и сушильной: под краном и сифоном', 'boiler');
  A('leak', mf.x1 + 250, cy(mf), null, 'у ввода воды и коллектора водопровода', 'boiler');
  A('leak', wh.x1 + 60, wh.y1 + 120, null, 'под водонагревателем и котлом', 'boiler');
  A('leak', cx(um), um.y1 + 220, null, 'под коллектором тёплого пола', 'boiler');
  A('leak', tub.x1 + 120, cy(tub), null, 'у ванны', 'bath1');
  const mb = fur('manifold', 1);
  if (mb) A('leak', mb.x1 + 140, cy(mb) + 120, null, 'под тумбой раковины: коллектор санузлов', 'bath1');
  A('leak', sh.x1 + 120, cy(sh), null, 'у душа', 'bath2');
  A('valve', mf.x1 + 120, mf.y0 - 120, 'E', 'кран с электроприводом на вводе', 'boiler');
  // газа нет; угарный газ возможен только от печи-камина — датчик CO в гостиной и ещё один в холле у спален
  A('co', cx(st) + 1600, st.y1 + 900, null, 'датчик угарного газа (CO) у печи-камина, на потолке', 'kitchen');
  for (const id of ['room1', 'room2', 'room3']) { const q = ctr(id); A('smoke', q[0] + 600, q[1] - 500, null, 'датчик дыма', id); }
  A('smoke', hc[0] - 900, hc[1], null, 'датчик дыма', 'hall');
  A('co', hc[0] + 1900, hc[1], null, 'датчик угарного газа (CO) у спален', 'hall');
  A('smoke', (c.Lp + c.XWm) / 2 + 700, (c.Tp + c.BTm) / 2 + 500, null, 'тепловой датчик: на кухне дымовой срабатывал бы от готовки', 'kitchen');
  A('smoke', (c.VB + c.XWm) / 2, (c.BTp + c.Bo) / 2 + 250, null, 'датчик дыма', 'boiler');
  A('pir', c.XWp + 150, c.Bo - 150, null, 'датчик движения: свет в прихожей', 'entry');
  A('pir', c.WLm - 150, c.Bp + 150, null, 'датчик движения: ночная подсветка холла', 'hall');
  A('pir', d1.a - 700, H, 'S', 'датчик движения: свет у входа', 'out');
  // тёплый пол: в каждой комнате датчик-термостат, сервоприводы на коллекторе открывают петли этой комнаты;
  // у холла и прихожей нет своих петель; у санузлов общая петля и один термостат в ванной
  A('th', c.XWm, pK.a - 450, 'W', 'термостат тёплого пола', 'kitchen');
  A('th', d3.a - 450, c.Bm, 'N', 'термостат тёплого пола', 'room2');
  A('th', d4.b + 450, c.Bm, 'N', 'термостат тёплого пола', 'room3');
  A('th', d6.b + 450, c.LWp, 'S', 'термостат тёплого пола', 'room1');
  A('th', d5.b + 250, c.LWp, 'S', 'термостат тёплого пола обоих санузлов: датчик в полу ванной, IP44 — петля у них общая', 'bath1');
  A('ufc', cx(um), um.y1, 'S', 'сервоприводы всех петель на коллекторе', 'boiler');
  const count = k => U.filter(d => d.k === k).length;
  return { devices: U, counts: { cam: count('cam'), leak: count('leak'), smoke: count('smoke'), ap: count('ap'), lan: count('lan'), th: count('th'), pir: count('pir'), co: count('co') } };
}

/* Участок: станция биоочистки, сброс, зоны и трассы. Станция — 5 м от дома (как септик по «Пособию по проектированию автономных
   инженерных систем одноквартирных домов»), 50 м до колодца — СанПиН 2.1.3684-21. Поля фильтрации нет: шурфы стоят с водой */
function siteFbs(S) {
  const { W, H, utils } = S;
  const xs = utils.riser.x;
  const vol = SITE.people * SITE.perDay;
  const st = SITE.st, a = st.a, q = SITE.people * SITE.perDay;
  const sep = { x0: xs - a / 2, x1: xs + a / 2, y0: H + SITE.bio, y1: H + SITE.bio + a };
  const sepC = [xs, (sep.y0 + sep.y1) / 2];
  const inL = SITE.bio, out = [[xs, sep.y1], [xs, sep.y1 + st.out]];
  return { xs, vol, q, sep, sepC, rings: [SITE.bio], wellR: SITE.well, inL, outL: st.out, cabL: SITE.bio + 3000,
    pipe: [[xs, H], [xs, sep.y0]], pipe2: out, outLen: SITE.bio,
    water: [[UTIL.waterX, H], [UTIL.waterX, H + 4500]], cable: [[UTIL.cableX, H], [UTIL.cableX, H + 4500]], W, H };
}

/* Станция биоочистки: какой корпус по глубине входа. Лоток входа — по уровню выпуска К1 из разреза ленты
   (верх трубы снаружи не мельче 0,7 м) и уклону 2 % до станции; без разреза — по 0,7 м + Ø110 + уклон */
function bioPick(L, sec) {
  const S = L.sys.site, st = SITE.st, a = st.a;
  let inv = SITE.sewerTop + 110 + Math.round(S.inL * SITE.slope);
  try { const k1 = sec && secFit(L, sec).byId['К1']; if (k1) inv = Math.round(-sec.g - (k1.zb - SITE.slope * (S.sep.y0 - L.H))); } catch (e) { /* оценка */ }
  const md = SITE.mods.find(m => inv <= m.max) || SITE.mods[SITE.mods.length - 1];
  const pit = a + 2 * st.pitGap, sand = Math.round((pit * pit * (md.h + st.base) - a * a * md.h) / 1e9 * 1.1 * 10) / 10;
  const topas = md.id === 'Миди' ? 'Топас 5 Пр' : md.id === 'Лонг' ? 'Топас 5 Лонг Пр' : 'Топас 5 Пр';
  return { model: `Астра 5${md.id ? ' ' + md.id : ''} ${st.pump} или ${topas}`, mod: md.id, h: md.h, inv, pit, sand, cem: Math.ceil(sand / 6 * 1300 / 50) };
}

/* Смета на стены: блоки, клей, перемычки, армопояса, арматура, гидроизоляция */
/* Хомуты верхнего пояса. Над проёмом пояс работает балкой на пролёт проёма (lintelCheck): там хомуты Ø6 через 150 —
   СП 63, п. 10.3.13: в балках высотой от 150 мм шаг не больше 0,75·h0 (≈ 157 мм при h0 = 250 − 41 = 209), даже если поперечную силу
   держит бетон; зона — проём и по 250 мм за края, на опоры. Над глухой кладкой пояс лежит на стене сплошь — через 400 */
const TOPB = { s: 150, s0: 400, over: 250, cover: 30, end: 50 };
// Координаты хомутов — один список и для развёртки, и для ведомости: на краях зоны усиления — по хомуту, внутри зоны
// шаг ровный и не больше 150, между зонами — ровный и не больше 400; первый и последний — в 50 мм от торца пояса стены
function topBeltStirrups(walls, T) {
  const out = [];
  for (const w of walls.filter(q => q.outer || q.bearing)) {
    const a0 = w.dir === 'x' ? w.x0 : w.y0, a1 = w.dir === 'x' ? w.x1 : w.y1, b = w.outer ? T - 100 : 250;
    const s0 = a0 + TOPB.end, s1 = a1 - TOPB.end;
    const zs = (w.openings || []).map(o => [Math.max(s0, o.a - TOPB.over), Math.min(s1, o.b + TOPB.over)]).filter(z => z[1] > z[0]).sort((p, q) => p[0] - q[0]), mz = [];
    for (const z of zs) { const l = mz[mz.length - 1]; if (l && z[0] <= l[1]) l[1] = Math.max(l[1], z[1]); else mz.push(z.slice()); }
    // участки по длине пояса: зона усиления или обычный, у каждого — свой наибольший шаг
    const segs = [];
    let u = s0;
    for (const z of mz) { if (z[0] > u + 1e-6) segs.push([u, z[0], TOPB.s0]); segs.push([z[0], z[1], TOPB.s]); u = z[1]; }
    if (s1 > u + 1e-6) segs.push([u, s1, TOPB.s0]);
    const pos = [];
    let maxOp = 0, max = 0;
    for (const [p, q, s] of segs) {
      const k = Math.max(1, Math.ceil((q - p) / s - 1e-9)), op = s === TOPB.s;
      if (op) maxOp = Math.max(maxOp, (q - p) / k); else max = Math.max(max, (q - p) / k);
      for (let i = 0; i <= k; i++) {
        const x = p + (q - p) * i / k;
        const last = pos[pos.length - 1];
        if (last && Math.abs(last.x - x) < 1) { last.op = last.op || op; continue; }
        pos.push({ x, op });
      }
    }
    const zone = sum(mz.map(z => z[1] - z[0])), nOp = pos.filter(p => p.op).length, n = pos.length;
    out.push({ id: w.id, zones: mz, zone, n, nOp, b, pos, maxOp, max,
      lenS: (2 * ((b - 2 * TOPB.cover) + (ROOF.belt - 2 * TOPB.cover)) + 150) / 1000 });
  }
  return out;
}
function estimateFbs(S) {
  const { W, H, T, walls } = S;
  // кладка — до верхнего пояса; высота перемычки
  const HM = ROOF.masonry, LH = 140;
  const LINT = [[1030, '2ПБ10-1'], [1290, '2ПБ13-1'], [1550, '2ПБ16-2'], [1680, '2ПБ17-2'], [1940, '2ПБ19-3'], [2200, '2ПБ22-3'],
    [2460, '2ПБ25-3'], [2590, '2ПБ26-4'], [2850, '2ПБ29-4'], [2980, '2ПБ30-4']];
  const pick = need => LINT.find(l => l[0] >= need) || LINT[LINT.length - 1];
  const ext = walls.filter(w => w.outer), bear = walls.filter(w => w.bearing);
  const len = w => (w.dir === 'x' ? w.x1 - w.x0 : w.y1 - w.y0);
  const lintels = [];
  const group = (ws, kind) => {
    let op = 0, li = 0;
    for (const w of ws) for (const o of w.openings) {
      const wo = o.b - o.a, hh = o.kind === 'win' ? o.top - o.sill : o.top;
      op += wo * hh;
      const [L, mark] = pick(wo + 500);
      const n = kind === 'ext' ? lintN(T) : 2;
      lintels.push({ id: o.id, kind, w: wo, L, mark, n });
      li += L * LH;
    }
    return { op: op / 1e6, li: li / 1e6 };
  };
  const lenExt = 2 * ((W - T) + (H - T)), lenBear = sum(bear.map(len));
  const ge = group(ext, 'ext'), gb = group(bear, 'bear');
  // дверца на чердак в восточном фронтоне — своя перемычка
  // дверца на чердак в восточном фронтоне — монолитная перемычка заодно с пяткой прогона (см. roofFbs), не 2ПБ
  if (S.rf && S.rf.door) { const dr = S.rf.door, dl = dr.lint; lintels.push({ id: 'дверца чердака', kind: 'gable', w: dr.y1 - dr.y0, L: dl ? dl.y1 - dl.y0 : 1100, mark: 'монолитная', n: 1, rc: true }); }
  // клей-пена: баллон 870 мл примерно на 1 м³ кладки в один блок; наружные стены — в один блок на всю толщину
  const mk = (name, L, hgt, th, g, block, bv, perCan) => {
    const area = L / 1000 * hgt / 1000 - g.op - g.li;
    const v = area * th / 1000;
    return { name, len: L / 1000, h: hgt / 1000, th, gross: L / 1000 * hgt / 1000, ops: g.op, area, v, block, pcs: Math.ceil(v * 1.05 / bv),
      cans: Math.ceil(v * 1.05 / perCan - 1e-9), perCan };
  };
  const masonry = [
    mk('Наружные стены', lenExt, HM, T, ge, `600×300×${T}`, 0.18 * T / 1000, 1.0),
    mk('Несущие внутренние стены', lenBear, HM, 250, gb, '600×300×250', 0.045, 1.0)
  ];
  // фронтоны над верхним поясом: западный и восточный — толщиной стены, внутренний — 250
  if (S.rf) for (const g of S.rf.gables) {
    const v = g.v, perCan = 1.0, bv = 0.18 * g.th / 1000;
    masonry.push({ name: g.name, len: (g.poly[g.poly.length - 1][0] - g.poly[0][0]) / 1000, h: g.hMax / 1000, th: g.th, gross: g.area, ops: 0, area: g.area, v,
      block: `600×300×${g.th}`, pcs: Math.ceil(v * 1.05 / bv), cans: Math.ceil(v * 1.05 / perCan - 1e-9), perCan, gable: true });
  }
  // первый ряд — на цементно-песчаный раствор 20–30 мм по гидроизоляции
  const row1 = (lenExt * T + lenBear * 250) / 1e6 * 0.025;
  const row1Bags = Math.ceil(row1 * 1850 / 40);
  const byMark = {};
  for (const l of lintels.filter(q => !q.rc)) byMark[l.mark] = (byMark[l.mark] || 0) + l.n;
  // армопояс по ФБС в несъёмной опалубке ЭППС 1200 × 300: бетонное ядро 400 × 300 — по оси ядра; на наружных лентах ядро
  // заподлицо с наружной гранью, внутренние ленты — между ядрами наружных; хомуты — по ядру с защитным слоем 30 мм
  const BC = FND.beltCore, cr = FBS.cross;
  const lenBelt = 2 * ((W - BC) + (H - BC)) + (H - 2 * BC) + (W - BC - cr.x1);
  const stir = (2 * ((BC - 60) + (FND.belt - 60)) + 150) / 1000;
  const belt = { len: lenBelt / 1000, conc: lenBelt / 1000 * BC / 1000 * FND.belt / 1000 * 1.03, forms: Math.ceil(lenBelt / 1200 * 1.05),
    r12: (lenBelt / 1000 * 4 * 1.1 + Math.ceil(lenBelt / 800) * 0.4 + 8 * 4 * 1.2) * 0.888, anchors: Math.ceil(lenBelt / 800),
    r6: Math.ceil(lenBelt / 400) * stir * 0.222, core: [BC, FND.belt] };
  // верхний пояс: по наружным стенам бетон (T − 100) × 250 и вкладыш ЭППС 100 снаружи, по несущим — 250 × 250 во всю толщину
  const stT = topBeltStirrups(walls, T);
  const top = { conc: (lenExt / 1000 * (T - 100) / 1000 * 0.25 + lenBear / 1000 * 0.25 * 0.25) * 1.03,
    r10: (lenExt + lenBear) / 1000 * 4 * 1.1 * 0.617, r6: sum(stT.map(s => s.n * s.lenS)) * 0.222, nStir: sum(stT.map(s => s.n)),
    nStirOp: sum(stT.map(s => s.nOp)), zoneOp: sum(stT.map(s => s.zone)) / 1000, stir: stT };
  // армирование кладки Ø8: первый и пятый ряд по наружным и несущим стенам, ряд под окнами
  const wins = ext.flatMap(w => w.openings.filter(q => q.kind === 'win'));
  // фронтоны — Ø8 в каждом третьем ряду, по длине ряда на этой высоте
  const gR8 = S.rf ? sum(S.rf.gables.map(g => { let s = 0; for (let h = 3 * 302; h < g.hMax; h += 3 * 302) s += 2 * (g.poly[g.poly.length - 1][0] - g.poly[0][0]) * (1 - h / g.hMax) / 1000; return s; })) : 0;
  const r8m = 2 * lenExt / 1000 * 2 + sum(wins.map(q => (q.b - q.a + 1800) / 1000)) * 2 + 2 * lenBear / 1000 * 2 + gR8;
  const wp = (lenExt * (T + 100) + lenBear * 350) / 1e6 * 2;                   // отсечная гидроизоляция в два слоя
  return { masonry, lintels, byMark, belt, top, r8: r8m * 0.395, r8m, wp, wpRolls: Math.ceil(wp * 1.1 / 10), HM, row1, row1Bags,
    chaseBags: Math.ceil(r8m * 0.025 * 0.025 * 1300 / 25) };          // штробы 25 × 25 мм на цементном клее
}

/* Перемычки над проёмами. 2ПБ по ГОСТ 948-84 (табл. 1) держат 1–4 кН/м — цифра после дефиса в марке, вместе со своим
   весом: это перемычки под кладку. Нагрузку по жёсткости не делим — проверяем две стадии.
   Бетонирование верхнего пояса: прочности у пояса ещё нет, перемычки держат кладку над собой, свежий бетон пояса, щиты
   и людей с инструментом; если не хватает — на время бетонирования и 7 суток после под перемычку ставят стойку.
   Стойки снимают, когда бетон пояса наберёт ~70 % прочности (как несущую опалубку пролётом до 6 м, СП 70.13330).
   В работе: всё, что выше кладки, — кровля, перекрытие, фронтон, пятки прогонов — держит верхний пояс, балкой на пролёт
   проёма с нижней арматурой 2 Ø10: изгиб и поперечная сила по бетону, без хомутов (в запас); перемычкам остаются кладка
   до пояса и свой вес. Пятка прогона — с распределением под 45° по фронтону. Нагрузки расчётные: γf ≈ 1,3 к нормативным. */
const LINTB = { conc: 1.2, form: 0.1, live: 1.0, gl: 1.3, Rbt: 0.9 };   // бетонирование: свежий бетон γf, щиты и люди, кН/м; Rbt В20, МПа
function lintelCheck(L) {
  const rf = L.sys.roof, R = ROOF, e = L.sys.est, z = rf.z, T = L.T, LH = 140, gf = 1.3, B = LINTB;
  const cvs = ['prof'].map(k => (rf.calc && rf.calc[k]) || roofCalc(rf, COVERS[k]));
  const cv = cvs.reduce((m, q) => (q.gCold > m.gCold ? q : m), cvs[0]);
  const SL = Object.fromEntries(stripLoads(L, rf, cv).map(s => [s.id, s]));
  const STRIP = { N: 'N', S: 'S', W: 'W', E: 'E', XW: 'cross', LW: 'long' };
  const overW = R.over + T / 2;
  // пятки прогонов (кН, расчётные) и стойки (кН, каждая — на свою тройную балку)
  const padP = p => (p.pur === 'V' ? cv.qPV * (cv.LPV / 2 + (p.id === 'W' ? overW : 0)) / 1000 + (p.id === 'XW' ? cv.NeXW : 0)
    : p.pur === 'E' ? cv.NeE + cv.qPE * overW / 1000 : cv.qPS * (cv.LPS / 2 + (p.id === 'W' ? overW : 0)) / 1000);
  const postLoads = rf.posts.map(p => ({ x: p.x, P: cv.Npost }));
  const self = 0.12 * LH / 1000 * FND.gConc * 1.1;                      // свой вес одной перемычки, кН/м
  const rows = [];
  for (const l of e.lintels) {
    if (l.kind === 'gable') {
      // дверца чердака: монолитная перемычка заодно с пяткой конькового прогона — пятка стоит прямо над дверцей.
      // Балка на пролёт дверцы с опиранием по 250: сосредоточенный груз пятки посередине и свой вес с весом пятки; В15,
      // 2 Ø12 снизу. Сечение — фактическое низкое, b × h от верха дверцы до низа пятки, и по изгибу, и по срезу: пятка
      // сверху есть только посередине, а у опор сечение низкое; её высоту в расчёт не берём — в запас. Срез — по бетону,
      // без хомутов (0,5·Rbt·b·h0, СП 63, п. 8.1.33), тоже в запас
      const dr = rf.door, dl = dr && dr.lint; if (!dl) continue;
      const pE = rf.pads.find(p => p.id === dr.gable && p.y0 < dl.y1 && p.y1 > dl.y0);
      const wo = dr.y1 - dr.y0, L0 = (wo + 250) / 1000, b = dl.x1 - dl.x0, hL = dl.z1 - dl.z0, h0 = hL - (dl.a || 42);
      const P = (pE ? padP(pE) + (pE.x1 - pE.x0) * (pE.y1 - pE.y0) * (pE.z1 - pE.z0) / 1e9 * FND.gConc * 1.1 : 0), gS = b / 1000 * hL / 1000 * FND.gConc * 1.1;
      const M = P * L0 / 4 + gS * L0 * L0 / 8, V = P / 2 + gS * L0 / 2;
      const As = dl.bot[0] * Math.PI * dl.bot[1] ** 2 / 4, xR = 435 * As / (8.5 * b), Mu = 435 * As * (h0 - xR / 2) / 1e6, Qb = 0.5 * 0.75 * b * h0 / 1000;
      const xi = xR / h0, stMax = 0.75 * h0;
      rows.push({ id: l.id, wall: dr.gable, kind: 'gable', w: wo, mark: l.mark, n: 1, q: 8 * M / (L0 * L0), qServ: 8 * M / (L0 * L0), qBuild: null, cap: 8 * Mu / (L0 * L0), props: false,
        ok: M <= Mu && V <= Qb && xi <= 0.49 && dl.st[1] <= stMax + 1e-9, belt: null, conc: pE ? ['пятка конькового прогона'] : [],
        rc: { b, h: hL, h0, P, M, Mu, V, Qb, xi, st: dl.st[1], stMax, use: Math.max(M / Mu, V / Qb) } });
      continue;
    }
    const w = L.walls.find(q => q.openings.some(o => o.id === l.id)); if (!w) continue;
    const o = w.openings.find(q => q.id === l.id), wo = o.b - o.a, th = w.outer ? T : w.bearing ? 250 : 100;
    const cap = Math.round(+String(l.mark).split('-')[1] * 9.81) / 10, top = o.top + LH;
    let qMas, belt = null, conc = [], qBuild = null;
    if (!w.outer && !w.bearing) {
      qMas = Math.max(0, z.ceil - top) / 1000 * th / 1000 * FND.wallG * 1.1;     // перегородка: кладка над дверью до потолка
    } else {
      qMas = Math.max(0, z.masonry - top) / 1000 * th / 1000 * FND.wallG * 1.1;
      const s = SL[STRIP[w.id]], gableWall = ['W', 'E', 'XW'].includes(w.id), yc = (o.a + o.b) / 2;
      // распределённое выше пояса: части нагрузки ленты, кроме стены; у фронтонов — фронтон над этим проёмом и пятки отдельно
      let qUp = s ? s.parts.filter(p => !/стена|фронтон|прогон|стойк/.test(p.name)).reduce((a, p) => a + p.v, 0) * gf : 0;
      if (gableWall) {
        const g = rf.gables.find(q => q.id === w.id), hg = g ? Math.max(0, rf.zb(yc) - R.gap - z.top) / 1000 : 0;
        qUp += g ? hg * g.th / 1000 * FND.wallG * 1.1 + (g.outer ? hg * FND.plaster.out * 1.2 : 0) : 0;
        for (const p of rf.pads.filter(q => q.id === w.id)) {
          const half = R.pad.l / 2 + Math.max(0, p.z0 - z.top), a = (p.y0 + p.y1) / 2 - half, b = (p.y0 + p.y1) / 2 + half;
          const ov = Math.max(0, Math.min(b, o.b + 125) - Math.max(a, o.a - 125));
          if (ov > 0) qUp += padP(p) / (2 * half / 1000) * ov / (wo + 250);      // доля распределённой пятки над пролётом
          if (ov > 0) conc.push(p.pur === 'V' || p.pur === 'E' ? 'пятка конькового прогона' : 'пятка бокового прогона');
        }
      }
      const bB = w.outer ? T - 100 : 250, hB = R.belt, gB = bB / 1000 * hB / 1000 * FND.gConc;
      qUp += gB * 1.1;
      const L0 = (wo + 250) / 1000;
      let M = qUp * L0 * L0 / 8, V = qUp * L0 / 2;
      if (w.id === 'LW') for (const pl of postLoads) {
        const a = (pl.x - (o.a - 125)) / 1000;
        if (a > 0 && a < L0) { M += pl.P * a * (L0 - a) / L0; V += pl.P * Math.max(a, L0 - a) / L0; if (!conc.includes('стойки прогона')) conc.push('стойки прогона'); }
      }
      const As = 2 * 78.5, Rs = 435, Rb = 11.5, h0 = hB - (TOPB.cover + 6 + 10 / 2), x = Rs * As / (Rb * bB), Mu = Rs * As * (h0 - x / 2) / 1e6;   // до оси Ø10: 30 + Ø6 + 5
      const Qb = 0.5 * B.Rbt * bB * h0 / 1000;                                      // кН, бетон без хомутов
      belt = { M, Mu, V, Qb, ok: M <= Mu && V <= Qb, use: Math.max(M / Mu, V / Qb), b: bB, h: hB };
      // бетонирование: кладка над перемычкой, свежий бетон пояса, щиты, люди с инструментом
      qBuild = (qMas + gB * B.conc + B.form * 1.1 + B.live * B.gl) / l.n + self;
    }
    const qServ = qMas / l.n + self, props = qBuild != null && qBuild > cap;
    rows.push({ id: l.id, wall: w.id, kind: l.kind, w: wo, mark: l.mark, n: l.n, q: props ? qServ : Math.max(qServ, qBuild ?? 0), qServ, qBuild, cap, props,
      ok: qServ <= cap && (!belt || belt.ok), belt, conc });
  }
  const bad = rows.filter(r => !r.ok), props = rows.filter(r => r.ok && r.props);
  const worst = rows.reduce((m, r) => (r.q / r.cap > m.q / m.cap ? r : m), rows[0]);
  const beltWorst = rows.filter(r => r.belt).reduce((m, r) => (!m || r.belt.use > m.belt.use ? r : m), null);
  return { rows, bad, props, worst, beltWorst, ok: !bad.length, padP };
}

/* Кладка на местное сжатие и класс блоков. СП 15.13330.2020, табл. 6.3: R кладки из автоклавных ячеистобетонных блоков
   на тяжёлом растворе; для кладки на клею R даёт производитель по испытаниям — берём столбец М50. Неавтоклавный пеноблок —
   × 0,9 (прим. 2 к табл. 6.3) и × 0,7 (п. 6.14), автоклавный газобетон — × 0,8 (п. 6.14). Местное сжатие — по прил. Ж:
   под жёсткой бетонной пяткой давление ровное (ψ = 1), под концом пояса или перемычки — треугольником (ψ = 0,5, d = 1,25,
   опора 250 мм); увеличение R на смятие не берём — в запас. D500 — плотность, а не прочность: класс B — по паспорту партии */
const MSC = { cls: [['B1,5', 0.6], ['B2', 0.8], ['B2,5', 1.0], ['B3,5', 1.3]], kNon: 0.9 * 0.7, kAuto: 0.8, a: 250, rec: 'B2,5' };
function masonryCheck(L) {
  const rf = L.sys.roof, lt = lintelCheck(L), items = [];
  for (const p of rf.pads) {
    if (rf.door && rf.door.lint && rf.door.lint.pad && p.id === rf.door.gable && p.y0 < rf.door.lint.y1 && p.y1 > rf.door.lint.y0) continue;   // стоит на перемычке дверцы
    const N = lt.padP(p), A = (p.x1 - p.x0) * (p.y1 - p.y0);
    items.push({ where: `пятка — ${p.note}`, N, s: N * 1000 / A, psi: 1 });
  }
  for (const r of lt.rows) {
    if (r.belt) items.push({ where: `опора пояса над ${r.id === 'проём' ? 'проёмом гардероба' : r.id}`, N: r.belt.V, s: r.belt.V * 1000 / (0.5 * 1.25 * MSC.a * r.belt.b), psi: 0.5 });
    if (r.rc) items.push({ where: 'опора перемычки дверцы чердака', N: r.rc.V, s: r.rc.V * 1000 / (0.5 * 1.25 * MSC.a * r.rc.b), psi: 0.5 });
  }
  items.sort((a, b) => b.s - a.s);
  const need = items.length ? items[0].s : 0, pick = k => (MSC.cls.find(([, R]) => R * k >= need - 1e-9) || [null])[0];
  const auto = pick(MSC.kAuto), non = pick(MSC.kNon);
  const recR = (MSC.cls.find(([c]) => c === MSC.rec) || MSC.cls[2])[1];
  return { items, need, auto, non, rec: MSC.rec, recUse: need / (recR * MSC.kNon), ok: !!non };
}

/* Инженерные вводы. Гильзы через фундамент привязаны к углам фундамента (круглые числа
   для разметки на месте), точки в помещениях — к стенам. */
const UTIL = {
  waterX: 1000,      // гильза воды: по южной грани от юго-западного угла
  waterFromS: 300,   // труба выходит из пола: от южной стены котельной
  cableX: 2800,      // гильза кабеля: по южной грани от юго-западного угла
  panelFromN: 450,   // ось щита: от северной стены котельной
  sewerFromE: 5000,  // выпуск: по южной грани от юго-восточного угла
  riserFromBM: -100,  // ось стояка: в середине стены между санузлами (BMp − 100)
  sinkFromW: 200,    // слив мойки: от западной стены кухни (по оси окна ОК-07)
  drainFromN: 150,   // трап: от северной стены котельной
  drainFromVB: 700,  // трап: от вентблока
  out: 2200          // длина линий снаружи на схеме
};

function buildUtils(W, H, g) {
  const Bm = g.Bo, BRm = g.boilerE, BTp = g.BTp, BTm = g.BTm, BMp = g.BMp, P1m = g.P1m, Lp = g.Lp, ok7 = g.ok7;
  const xw = UTIL.waterX, xc = UTIL.cableX, xs = g.riserX ?? (W - UTIL.sewerFromE);
  const dxr = Math.min(260, P1m - xs - 50);   // размер от стояка до южной стены — между стояком и стеной
  const water = { x: xw, y: Bm - UTIL.waterFromS };
  const panel = { x: BRm, y: g.panelY };
  const riser = { x: xs, y: BMp + UTIL.riserFromBM };
  const sink = { x: Lp + UTIL.sinkFromW, y: ok7 };
  const drain = g.drain || { x: g.VB + UTIL.drainFromVB, y: BTp + UTIL.drainFromN };
  const xj = g.kJoin ?? drain.x;   // где кухонный отвод Ø50 входит в общий лежак Ø110
  const yk = g.yk; // линия под столешницей кухни
  const lines = [
    { id: 'inlet', net: 'w', d: 32, pts: [[xw, H], [xw, water.y]], out: [[xw, H], [xw, H + UTIL.out]], dir: 'in' },
    { id: 'cable', net: 'e', pts: [[xc, H], [xc, Bm - 150], [BRm - 100, Bm - 150], [BRm - 100, panel.y]], out: [[xc, H], [xc, H + UTIL.out - 700]], dir: 'in' },
    { id: 'outlet', net: 'k', d: 110, pts: [[xs, riser.y], [xs, H]], out: [[xs, H], [xs, H + UTIL.out]], dir: 'out' },
    { id: 'kitchen', net: 'k', d: 50, pts: [[sink.x, sink.y], [sink.x, yk], [xj, yk]] },
    { id: 'main', net: 'k', d: 110, pts: [[xj, yk], [xs, yk], [xs, riser.y]] },
    { id: 'trap', net: 'k', d: 50, pts: [[drain.x, drain.y], [drain.x, yk]] }
  ];
  const dims = [
    { net: 'w', a: [0, H + 450], b: [xw, H + 450], ext: [0, xw] },
    { net: 'w', a: [Lp, water.y - 260], b: [xw, water.y - 260] },
    { net: 'w', a: [xw + 260, water.y], b: [xw + 260, Bm] },
    { net: 'e', a: [0, H + 900], b: [xc, H + 900], ext: [0, xc] },
    g.panelRef === 'S' ? { net: 'e', a: [BRm - 320, panel.y], b: [BRm - 320, Bm] } : { net: 'e', a: [BRm - 320, BTp], b: [BRm - 320, panel.y] },
    { net: 'k', a: [xs, H + 450], b: [W, H + 450], ext: [xs, W] },
    { net: 'k', a: [xs, riser.y + 200], b: [P1m, riser.y + 200] },
    { net: 'k', a: [xs + dxr, riser.y], b: [xs + dxr, Bm] },
    { net: 'k', a: [sink.x + 260, sink.y], b: [sink.x + 260, BTm] },
    { net: 'k', a: [drain.x, drain.y + 260], b: [BRm, drain.y + 260] }
  ].map(d => Object.assign(d, { len: Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) }));
  const info = {
    waterX: xw, waterFromW: xw - Lp, waterFromS: UTIL.waterFromS,
    cableX: xc, cableToWater: xc - xw, panelRef: g.panelRef, panelDist: g.panelRef === 'S' ? Bm - panel.y : panel.y - BTp,
    sewerFromE: W - xs, riserFromP1: P1m - xs, riserFromS: Bm - riser.y, riserFromBM: UTIL.riserFromBM,
    sinkFromW: UTIL.sinkFromW, sinkFromCorner: BTm - sink.y, drainFromE: BRm - drain.x,
    waterToSewer: xs - xw, panelToDrain: Math.hypot(panel.x - drain.x, panel.y - drain.y),
    panelToWater: Math.hypot(panel.x - water.x, panel.y - water.y),
    greyLen: Math.abs(yk - sink.y) + Math.abs(xs - sink.x) + Math.abs(riser.y - yk),
    outletLen: H - riser.y
  };
  return { water, panel, riser, sink, drain, lines, dims, info };
}

/* Уклоны по СП 30.13330: Ø50 — 0,03, Ø110 — 0,02. Глубина считается от самого дальнего
   вывода: там низ трубы на minCover ниже чистого пола, дальше по уклону до выпуска. */
const SEWER = { minCover: 350 };
/* Водопровод. Слив раковины в санузле с ванной — в sinkK от стены, перед коллектором санузлов. Расходы приборов, л/с,
   холодная и горячая — СП 30.13330, прил. А (стиральная — по паспортам машин, ~0,15). Магистраль к коллектору санузлов —
   на два прибора сразу (самые большие расходы среди его приборов); скорость в ней держим до vMax: быстрее — шумно и
   теряется напор. Трубы PE-Xa 20×2,8 и 25×3,5 — внутренний диаметр, мм; местные потери — 30 % к потерям по длине */
const WATER = { sinkK: 200, vMax: 1.5, nu: 1.0e-6, local: 1.3, id: { 20: 14.4, 25: 18.0 },
  q: { 'Мойка': [0.09, 0.09], 'Раковина': [0.09, 0.09], 'Рукомойник': [0.09, 0.09], 'Ванна': [0.18, 0.18], 'Душ': [0.09, 0.09], 'Унитаз': [0.1, 0], 'Стиральная': [0.15, 0] } };
function waterPlan(L) {
  const u = L.utils, Wt = WATER, M = u.wMans || {}, wl = u.lines.filter(l => l.net === 'w' && l.pipes);
  const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), plen = pts => sum(pts.slice(1).map((p, i) => seg(pts[i], p)));
  const len = { 20: 0, 25: 0 }, runs = new Map(), key = p => `${p.man}|${p.room}|${p.fx}|${p.k}`;
  for (const l of wl) { const s = plen(l.pts); for (const p of l.pipes) { len[p.d] = (len[p.d] || 0) + s / 1000; const r = runs.get(key(p)) || Object.assign({ L: 0 }, p); r.L += s; runs.set(key(p), r); } }
  for (const p of (M.bath && M.bath.direct) || []) if (!runs.has(key(p))) runs.set(key(p), Object.assign({ L: 0, direct: true }, p));
  const pipes = [...runs.values()];
  const NAME = { boiler: ['Коллектор котельной', 'котельная', 'у ввода воды, на западной стене'], bath: ['Коллектор санузлов', 'санузлы', 'за тумбой раковины в санузле с ванной'] };
  const mans = ['boiler', 'bath'].filter(id => M[id]).map(id => {
    const ps = pipes.filter(p => p.man === id);
    return { id, name: NAME[id][0], short: NAME[id][1], where: NAME[id][2], f: M[id].f, c: ps.filter(p => p.k === 'c').length, h: ps.filter(p => p.k === 'h').length, pipes: ps };
  });
  const outs = sum(mans.map(m => m.c + m.h));
  // магистраль: расход — два прибора сразу; скорость и потери напора по длине трассы
  const bm = mans.find(m => m.id === 'bath');
  const top2 = k => { const qs = (bm ? bm.pipes.filter(p => p.k === k) : []).map(p => (Wt.q[p.fx] || [0.1, 0.1])[k === 'c' ? 0 : 1]).sort((a, b) => b - a); return (qs[0] || 0) + (qs[1] || 0); };
  const run = pipes.find(p => p.fx === 'Коллектор санузлов' && p.k === 'c'), Lm = run ? run.L : 0;
  const q = { c: top2('c'), h: top2('h') }, qM = Math.max(q.c, q.h);
  const vel = d => qM / 1000 / (Math.PI * (Wt.id[d] / 1000) ** 2 / 4);
  const dp = d => { const v = vel(d), D = Wt.id[d] / 1000, lam = 0.3164 / (v * D / Wt.nu) ** 0.25; return lam * (Lm / 1000 / D) * 1000 * v * v / 2 * Wt.local / 1e5; };
  const main = { L: Lm, q, qM, v: { 20: vel(20), 25: vel(25) }, dp: { 20: dp(20), 25: dp(25) } };
  main.ok = main.v[25] <= Wt.vMax + 1e-9;
  // канализация: где прочищать без вскрытия пола — СП 30.13330.2020, п. 18.26 (в начале участков, у стояка, в удобных
  // местах); при скрытом стояке напротив ревизии — люк не меньше 0,3 × 0,4 м (п. 18.9)
  const K = id => u.lines.find(l => l.net === 'k' && l.id === id), st = n => u.stubs.find(s => s.net === 'k' && s.name === n);
  const along = (l, p) => { let s = 0; for (let k = 0; k < l.pts.length - 1; k++) { const a = l.pts[k], b = l.pts[k + 1], Lk = seg(a, b);
    const t = Lk ? ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (Lk * Lk) : 0;
    if (t >= -1e-6 && t <= 1 + 1e-6 && seg(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < 3) return s + t * Lk; s += Lk; } return null; };
  const kL = K('kitchen'), mL = K('main'), oL = K('outlet'), trL = K('trap'), sink = st('Мойка'), trap = st('Трап'), rs = u.riser;
  const clean = [];
  if (kL && mL && oL && sink && trap) {
    const tee = trL.pts[trL.pts.length - 1], aT = along(kL, tee) ?? 0, kLen = plen(kL.pts), mLen = plen(mL.pts);
    clean.push(
      { id: 'П1', kind: 'прочистка', d: 50, x: sink.x, y: sink.y, room: 'kitchen', part: true, at: 'в шкафу мойки, над полом', how: 'тройник с заглушкой на выпуске сифона: открыть шкаф', to: 'отвод мойки и лежак — до трапа котельной', run: aT },
      { id: 'П2', kind: 'трап', d: 50, x: trap.x, y: trap.y, room: 'boiler', part: false, at: 'в полу котельной', how: 'снять решётку и затвор трапа', to: 'лежак от трапа до стояка', run: kLen - aT + mLen },
      { id: 'П3', kind: 'прочистка', d: 110, x: rs.x - 160, y: rs.y, room: 'bath2', part: true, hatch: true, at: 'в полу у стены санузлов', how: 'тройник 45° с заглушкой в конце лежака, выведен в пол; лючок в плитке пола', to: 'лежак против хода стоков — до трапа', run: kLen - aT + mLen },
      { id: 'Р1', kind: 'ревизия', d: 110, x: rs.x, y: rs.y, room: 'bath2', part: true, hatch: true, h: 1000, at: 'на стояке, 1,0 м от пола', how: 'люк 300 × 400 в стене напротив ревизии (со стороны душевой)', to: 'стояк и выпуск до станции', run: plen(oL.pts) + SITE.bio });
  }
  // отводы приборов — короткие, прочищаются через сифон или выпуск самого прибора
  const branches = u.lines.filter(l => l.net === 'k' && l.branch).map(l => ({ d: l.d, L: plen(l.pts) }));
  return { len, pipes, mans, outs, main, clean, branchMax: Math.max(0, ...branches.map(b => b.L)), dhw: dhwCalc(DHW) };
}
function sewerLevels(lines, minCover) {
  const K = lines.filter(l => l.net === 'k');
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const Fon = (m, p) => {
    for (let k = 0; k < m.pts.length - 1; k++) {
      const a = m.pts[k], b = m.pts[k + 1], L = len(a, b);
      if (L < 1e-6) continue;
      const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L);
      if (t < -1e-6 || t > 1 + 1e-6) continue;
      if (Math.hypot(p[0] - (a[0] + (b[0] - a[0]) * t), p[1] - (a[1] + (b[1] - a[1]) * t)) > 3) continue;
      return m.F[k] + (m.F[k + 1] - m.F[k]) * t;
    }
    return null;
  };
  const fill = (l, Fend) => {
    l.slope = l.d >= 110 ? 0.02 : 0.03;
    const F = new Array(l.pts.length);
    F[F.length - 1] = Fend;
    for (let k = F.length - 2; k >= 0; k--) F[k] = F[k + 1] + l.slope * len(l.pts[k], l.pts[k + 1]);
    l.F = F;
  };
  fill(K.find(l => l.id === 'outlet'), 0);
  let todo = K.filter(l => !l.F);
  for (let pass = 0; todo.length && pass < 20; pass++) {
    todo = todo.filter(l => {
      const last = l.pts[l.pts.length - 1];
      for (const m of K) {
        if (!m.F || m === l) continue;
        const f = Fon(m, last);
        if (f !== null) { fill(l, f); return false; }
      }
      return true;
    });
  }
  const E = -minCover - Math.max(...K.filter(l => l.F).map(l => l.F[0]));
  for (const l of K) if (l.F) l.lv = l.F.map(f => E + f);
  const levelAt = p => {
    for (const m of K) if (m.F) { const f = Fon(m, p); if (f !== null) return E + f; }
    return null;
  };
  return { E, levelAt };
}

// ---------- проходы через ленты: разрез и проверка гильз ----------
const SEC = { belt: 300, row: 580, joint: 20 };
const CORES = [52, 62, 72, 82, 92, 102, 112, 122, 132, 142, 152, 162, 172, 182, 202, 225];
function secFit(L, sec) {
  const { f, g } = sec, rows = FND.rows;
  const bTop = -f, bBot = -f - SEC.belt;
  const rTop = r => bBot - r * (SEC.row + SEC.joint), rBot = r => rTop(r) - SEC.row;
  const sole = rBot(rows - 1), ground = -g;
  // место под отверстие: в поясе гильзу ставят в опалубку до заливки — размер по гильзе, 40 мм бетона до граней пояса;
  // в блоке ФБС сверлят алмазной коронкой — размер по коронке, не меньше 30 мм бетона до верха и низа блока
  const slots = [{ k: 'belt', lo: bBot + 40, hi: bTop - 40 }];
  for (let r = 0; r < rows; r++) slots.push({ k: 'row', r, lo: rBot(r) + 30, hi: rTop(r) - 30, top: rTop(r), bot: rBot(r) });
  const fits = (zc, hole) => slots.find(q => zc - hole(q) / 2 >= q.lo - 0.5 && zc + hole(q) / 2 <= q.hi + 0.5);
  // ближайшее место целиком в поясе или в блоке; самотечным трубам — только ниже
  const near = (zc, hole, down) => {
    let best = null;
    for (const q of slots) {
      const d = hole(q), lo = q.lo + d / 2, hi = q.hi - d / 2;
      if (hi < lo) continue;
      const z = Math.min(Math.max(zc, lo), hi);
      if (down && z > zc + 0.5) continue;
      if (!best || Math.abs(z - zc) < Math.abs(best.z - zc)) best = { z, q };
    }
    return best;
  };
  const sl = L.utils.sleeves, byId = {};
  let dropK2 = 0;
  for (const id of ['К2', ...sl.map(s => s.id).filter(q => q !== 'К2')]) {
    const s = sl.find(q => q.id === id);
    if (!s) continue;
    const r = { s, natural: null, shift: 0, drop: 0 };
    let zc;
    if (s.screed) {
      // трубы отопления в дверном проёме лежат в стяжке на поясе: над поясом нужно не меньше 80 мм пола
      zc = bTop + s.d / 2;
      Object.assign(r, { slot: f >= 80 ? { k: 'screed' } : null, zc, zb: zc - s.pd / 2, top: zc + s.d / 2, bot: zc - s.d / 2, below: false, fromGround: null, core: null });
      byId[id] = r;
      continue;
    }
    if (s.kind === 'pressure') zc = bTop - SEC.belt / 2;
    else if (s.kind === 'ground') zc = ground - s.depth + (s.center ? 0 : s.pd / 2);
    else {
      r.natural = s.level + (s.exit ? dropK2 : 0);
      let zb = r.natural;
      if (s.exit) zb = Math.min(zb, ground - SITE.sewerTop - s.pd);   // верх трубы снаружи не мельче 0,7 м
      r.drop = r.natural - zb;
      zc = zb + s.pd / 2;
    }
    // сначала — чем сверлить, потом по этому диаметру — где отверстие
    r.core = CORES.find(c => c >= s.d + 10) || s.d + 12;
    const hole = q => (q.k === 'row' ? r.core : s.d);
    r.slot = fits(zc, hole);
    if (!r.slot) {
      const alt = near(zc, hole, s.kind === 'gravity');
      if (alt) { r.shift = alt.z - zc; zc = alt.z; r.slot = alt.q; }
    }
    if (s.kind === 'gravity') r.drop -= r.shift;
    if (id === 'К2') { dropK2 = r.shift; r.slope = 0.02 + (s.run > 0 ? -r.shift / s.run : 0); }
    r.zc = zc;
    r.zb = s.center ? zc : zc - s.pd / 2;
    r.top = zc + s.d / 2; r.bot = zc - s.d / 2;
    r.below = r.bot < sole;
    r.fromGround = s.exit ? ground - r.zb : null;
    // отверстие и сколько бетона остаётся до граней блока (или пояса)
    r.hole = r.slot ? hole(r.slot) : r.core; r.drill = !!(r.slot && r.slot.k === 'row');
    if (r.slot && r.slot.k === 'row') r.edge = Math.min(zc - r.hole / 2 - r.slot.bot, r.slot.top - (zc + r.hole / 2));
    else if (r.slot) r.edge = Math.min(zc - s.d / 2 - bBot, bTop - (zc + s.d / 2));
    byId[id] = r;
  }
  const adj = sewerAdjust(L, -dropK2);
  return { list: sl.map(s => byId[s.id]).filter(Boolean), byId, bTop, bBot, rTop, rBot, sole, ground, rows, f, g, dropK2, levelAt: adj.levelAt, sewer: adj.lines };
}
/* Отметки канализации с учётом прохода К2: если его опустили, чтобы труба легла в блок, лежак от начала уклона до ленты
   идёт круче, всё ниже по течению — магистраль и выпуск — опускается на столько же, и ветки опускаются на столько, на сколько
   опустилось место, где они впадают: стыки сходятся, уклоны веток не меняются. d — на сколько опустили, мм */
function sewerAdjust(L, d) {
  const K = ((L.utils || {}).lines || []).filter(l => l.net === 'k' && l.lv), s2 = ((L.utils || {}).sleeves || []).find(s => s.id === 'К2');
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const locate = (l, p) => {
    let s = 0;
    for (let k = 0; k < l.pts.length - 1; k++) {
      const a = l.pts[k], b = l.pts[k + 1], Lk = len(a, b);
      if (Lk > 1e-6) {
        const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (Lk * Lk);
        if (t >= -1e-6 && t <= 1 + 1e-6 && Math.hypot(p[0] - (a[0] + (b[0] - a[0]) * t), p[1] - (a[1] + (b[1] - a[1]) * t)) <= 3) return { k, t, s: s + t * Lk };
      }
      s += Lk;
    }
    return null;
  };
  const cum = l => l.pts.map((p, k) => sum(l.pts.slice(1, k + 1).map((q, i) => len(l.pts[i], q))));
  const sh = new Map();
  const main = d > 0.5 && s2 ? K.find(l => locate(l, [s2.x, s2.y])) : null;
  if (main) {
    const at = locate(main, [s2.x, s2.y]).s, s0 = Math.max(0, at - (s2.run || 0));
    sh.set(main, s => (s >= at - 1e-6 ? d : s <= s0 ? 0 : d * (s - s0) / (at - s0)));
    // ниже по течению — до выпуска — на всю величину
    for (let cur = main, guard = 0; guard < 20; guard++) {
      const last = cur.pts[cur.pts.length - 1], par = K.find(m => m !== cur && !sh.has(m) && locate(m, last));
      if (!par) break;
      sh.set(par, () => d); cur = par;
    }
    // ветки — на столько, на сколько опустилось место впадения
    for (let pass = 0; pass < 20; pass++) {
      let more = false;
      for (const l of K) {
        if (sh.has(l)) continue;
        const last = l.pts[l.pts.length - 1];
        for (const [m, fn] of sh) { const q = locate(m, last); if (q) { const v = fn(q.s); sh.set(l, () => v); more = true; break; } }
      }
      if (!more) break;
    }
  }
  // у магистрали сдвиг меняется посреди отрезка — в начале уклона и у К2 добавляем точки, иначе интерполяция по старым
  // вершинам дала бы ступеньку в местах, где впадают ветки
  const brk = main ? (() => { const at = locate(main, [s2.x, s2.y]).s; return [Math.max(0, at - (s2.run || 0)), at]; })() : [];
  const refine = l => {
    const c = cum(l), pts = [l.pts[0]], lv = [l.lv[0]], ss = [0];
    for (let k = 1; k < l.pts.length; k++) {
      if (l === main) for (const b of brk) if (b > c[k - 1] + 1 && b < c[k] - 1) {
        const t = (b - c[k - 1]) / (c[k] - c[k - 1]), a = l.pts[k - 1], q = l.pts[k];
        pts.push([a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]); lv.push(l.lv[k - 1] + (l.lv[k] - l.lv[k - 1]) * t); ss.push(b);
      }
      pts.push(l.pts[k]); lv.push(l.lv[k]); ss.push(c[k]);
    }
    return { pts, lv, ss };
  };
  const lines = K.map(l => { const fn = sh.get(l) || (() => 0), r = refine(l); return { id: l.id, l, pts: r.pts, lv: r.lv.map((v, i) => v - fn(r.ss[i])) }; });
  const levelAt = p => {
    for (const q of lines) { const at = locate({ pts: q.pts }, p); if (at) return q.lv[at.k] + (q.lv[at.k + 1] - q.lv[at.k]) * at.t; }
    return null;
  };
  return { lines, levelAt };
}


/* Привязки выводов к граням лент ФБС. Каждая точка лежит в одной из трёх «ячеек» между лентами;
   размеры — от ближайших к помещению граней. Близкие параллельные размеры разносятся. */
function fbsAnchors(stubs, rooms, W, H) {
  const o = FBS.outer, cr = FBS.cross, lg = FBS.long;
  const bays = [
    { x0: o, x1: cr.x0, y0: o, y1: H - o },
    { x0: cr.x1, x1: W - o, y0: o, y1: lg.y0 },
    { x0: cr.x1, x1: W - o, y0: lg.y1, y1: H - o }
  ];
  const avg = a => a.reduce((p, q) => p + q, 0) / a.length;
  const dims = [];
  for (const net of ['k', 'w']) {
    const list = stubs.filter(s => s.net === net);
    const groups = new Map();
    for (const st of list) {
      if (!groups.has(st.room)) groups.set(st.room, []);
      groups.get(st.room).push(st);
    }
    const ref = new Map();
    for (const [room, g] of groups) {
      const b = bays.find(q => g[0].x >= q.x0 && g[0].x <= q.x1 && g[0].y >= q.y0 && g[0].y <= q.y1);
      const mx = avg(g.map(t => t.x)), my = avg(g.map(t => t.y));
      const r = rooms.find(q => q.id === room);
      const c = r ? r.centroid : [mx, my];
      for (const st of g) ref.set(st, { fx: mx - b.x0 <= b.x1 - mx ? b.x0 : b.x1, fy: my - b.y0 <= b.y1 - my ? b.y0 : b.y1, c });
    }
    const placed = [];
    const free = (axis, v, a0, a1) => !placed.some(p => p.axis === axis && Math.abs(p.v - v) < 150 && p.a0 < a1 + 60 && p.a1 > a0 - 60);
    const put = (st, axis) => {
      const R = ref.get(st);
      const f = axis === 'x' ? R.fx : R.fy, own = axis === 'x' ? st.y : st.x, tip = axis === 'x' ? st.x : st.y;
      const a0 = Math.min(f, tip), a1 = Math.max(f, tip);
      const sg = (axis === 'x' ? R.c[1] : R.c[0]) >= own ? 1 : -1;
      let v = own;
      for (let k = 0; k < 6; k++) { v = own + sg * k * 190; if (free(axis, v, a0, a1)) break; }
      placed.push({ axis, v, a0, a1 });
      const P = (u, w) => (axis === 'x' ? [u, w] : [w, u]);
      dims.push({ net, axis, a: P(f, v), b: P(tip, v), len: a1 - a0, stub: st,
        ext: Math.abs(v - own) > 1 ? [P(tip, own), P(tip, v + sg * 60)] : null });
    };
    const byLen = axis => list.slice().sort((p, q) => {
      const rp = ref.get(p), rq = ref.get(q);
      return (axis === 'x' ? Math.abs(p.x - rp.fx) - Math.abs(q.x - rq.fx) : Math.abs(p.y - rp.fy) - Math.abs(q.y - rq.fy));
    });
    for (const st of byLen('x')) put(st, 'x');
    for (const st of byLen('y')) put(st, 'y');
  }
  return dims;
}

const DIM_MIN = 550, DIM_OFF = 300;
function roomDims(room, walls) {
  const p = room.poly, out = [];
  const seen = [];
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    const horiz = Math.abs(y1 - y2) < 0.5;
    const a = horiz ? Math.min(x1, x2) : Math.min(y1, y2);
    const b = horiz ? Math.max(x1, x2) : Math.max(y1, y2);
    const fixed = horiz ? y1 : x1;
    const mid = (a + b) / 2;
    // наружу — в сторону, где нет помещения
    const probeIn = horiz ? inPoly(p, mid, fixed + 4) : inPoly(p, fixed + 4, mid);
    const outSign = probeIn ? -1 : 1;
    const ivs = [];
    for (const w of walls) {
      if (horiz) {
        const yy = fixed + outSign * 3;
        if (yy > w.y0 && yy < w.y1) {
          const s = Math.max(a, w.x0), e = Math.min(b, w.x1);
          if (e - s > 1) ivs.push([s, e]);
        }
      } else {
        const xx = fixed + outSign * 3;
        if (xx > w.x0 && xx < w.x1) {
          const s = Math.max(a, w.y0), e = Math.min(b, w.y1);
          if (e - s > 1) ivs.push([s, e]);
        }
      }
    }
    ivs.sort((u, v) => u[0] - v[0]);
    const runs = [];
    for (const iv of ivs) {
      const last = runs[runs.length - 1];
      if (last && iv[0] <= last[1] + 1) last[1] = Math.max(last[1], iv[1]);
      else runs.push(iv.slice());
    }
    runs.forEach((run, k) => {
      const len = run[1] - run[0];
      if (len < DIM_MIN) return;
      const key = (horiz ? 'h' : 'v') + Math.round(run[0]) + ':' + Math.round(run[1]);
      if (seen.includes(key)) return;
      seen.push(key);
      const off = fixed - outSign * DIM_OFF;
      out.push(horiz
        ? { room: room.id, key: room.id + ':' + i + ':' + k, x0: run[0], y0: off, x1: run[1], y1: off, len, horiz }
        : { room: room.id, key: room.id + ':' + i + ':' + k, x0: off, y0: run[0], x1: off, y1: run[1], len, horiz });
    });
  }
  return out;
}
// ==ENGINE END==


if (typeof module !== 'undefined') module.exports = { FD_DEF, WALL_T, ELV, lintN, buildLayout, SRC, FOUND, ROOMS, FBS, SITE, CLIMATE, ENV, estimateAll, estTotals, estPrice, EST_STAGES, ESTP, elecCables, porchGeo, foundFbs, foundMaterials, foundSteps, floorZones, floorNorm, floorPsi, FLOOR_PSI, ZONES_R, FND, SOILS, PADS, HEAVE, ROOF, planStages, planSchedule, planCosts, planCash, planLead, PLAN_SEASON, PLAN_KIND, KGD_T, msPlan, msPlanCached, MS, elecPanel, elecLineLen, ELP, lvPanel, LVP, leakPlan, LKP, odPlan, ODP, wzPlan, WZP, roofCut, CUT, floorLevels, ufhAudit, UFHC, floorTrace, traceInsideRooms, stPlan, STP, STOVE, ventAero, VAE, COVERS, lintelCheck, stripLoads, roofCalc, masonryCheck, MSC, topBeltStirrups, TOPB, rectsUnion, secFit, sewerAdjust, SEC, CORES, elecFeedDrop, waterPlan, dhwCalc, WATER, DHW, elecSteelLen, AV, FLOOR_PSI_REP, bioPick, GKL, gklPlan, gklFloor, gklSpans, partWalls, boilerRoom, waterRho, BRM, PUR, purSec, purTxt, VKEY, pipeKit, pipeCut, sewerKit, stormKit, stationKit, ventBlockMas, PIPES, deliveryPlan, dlvKits, dlvPack, DLV, DLV_STEP, DLV_CAT, DLV_LEAD};
