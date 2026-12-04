// 맵 점검: 길이 자기 자신과 겹치지 않는지, 코너가 너무 급하지 않은지, 화면(카메라) 안에 들어가는지, 다리/개울이 다른 길과 겹치지 않는지
const fs = require('fs'), vm = require('vm'), path = require('path');
const TRACKS = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/maps.js'), 'utf8') + ';TRACKS');
const { PHYS } = require('../public/physics.js'), HW = PHYS.HW,
  VIEW = { x0: -690, x1: 1730, y0: -1150, y1: 140 };
const { spline } = require('../public/physics.js');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
let fail = 0;
for (const [id, d] of Object.entries(TRACKS)) {
  const T = spline(d.cp, d.per || 24), N = T.length, gap = (i, j) => Math.min(Math.abs(i - j), N - Math.abs(i - j));
  let minD = 1e9, minR = 1e9, len = 0;
  for (let i = 0; i < N; i++) len += dist(T[i], T[(i + 1) % N]);
  const thr = Math.round(650 / (len / N)); len = 0;
  for (let i = 0; i < N; i++) {
    len += dist(T[i], T[(i + 1) % N]);
    for (let j = i + 1; j < N; j++) if (gap(i, j) >= thr) minD = Math.min(minD, dist(T[i], T[j]));
    const a = T[(i + N - 3) % N], b = T[i], c = T[(i + 3) % N], A = dist(a, b), B = dist(b, c), C = dist(a, c);
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    if (area > 1e-6) minR = Math.min(minR, A * B * C / (4 * area));
  }
  const xs = T.map(p => p[0]), ys = T.map(p => p[1]), m = HW + 15;
  const bx = Math.min(...xs) - m, bX = Math.max(...xs) + m, by = Math.min(...ys) - m, bY = Math.max(...ys) + m;
  let bi = 0, bd = 1e9; T.forEach((p, i) => { const q = d.bridge ? dist(p, d.bridge) : 0; if (q < bd) { bd = q; bi = i; } });
  const t = [T[(bi + 1) % N][0] - T[(bi - 1 + N) % N][0], T[(bi + 1) % N][1] - T[(bi - 1 + N) % N][1]], l = Math.hypot(...t), n = [-t[1] / l, t[0] / l], P = T[bi];
  let riv = 1e9; for (let j = 0; j < N; j++) if (gap(bi, j) >= Math.round(500 / (len / N))) { const w = [T[j][0] - P[0], T[j][1] - P[1]], s = Math.max(-(d.rl || 340), Math.min(d.rl || 340, w[0] * n[0] + w[1] * n[1])); riv = Math.min(riv, Math.hypot(w[0] - n[0] * s, w[1] - n[1] * s)); }
  let nearHouse = 0; [...d.s, ...d.h].forEach(h => { if (Math.min(...T.map(p => dist(p, h))) < HW + 60) nearHouse++; });
  const errs = [];
  if (minD < 2 * HW + 30) errs.push('길이 자기 자신과 너무 가까움(' + minD.toFixed(0) + ')');
  if (minR < 100) errs.push('급커브(반지름 ' + minR.toFixed(0) + ')');
  if (bx < VIEW.x0 || bX > VIEW.x1 || by < VIEW.y0 || bY > VIEW.y1) errs.push('화면 밖으로 나감 x[' + bx.toFixed(0) + ',' + bX.toFixed(0) + '] y[' + by.toFixed(0) + ',' + bY.toFixed(0) + ']');
  if (!d.noBridge && bd > 40) errs.push('다리 위치가 길에서 멀음(' + bd.toFixed(0) + ')');
  if (!d.noBridge && riv < HW + 60) errs.push('개울이 다른 길과 겹침(' + riv.toFixed(0) + ')');
  console.log((errs.length ? '❌ ' : '✅ ') + id + '  길이≈' + len.toFixed(0) + '  최소간격 ' + minD.toFixed(0) + '  최소반지름 ' + minR.toFixed(0) + '  개울여유 ' + riv.toFixed(0) + (nearHouse ? '  (길에 가까운 집 ' + nearHouse + '채는 자동 제외됨)' : ''));
  // 장식이 주행 경계(도로)를 가리지 않는지: 특수 장식은 도로 끝에서 충분히 떨어져 있어야 함 (아치/터널 기둥은 도로 바깥 20px에 서 있음)
  if (d.deco) { const near = p => Math.min(...T.map(q => dist(q, p)));
    const list = [['큰 트리', d.deco.big, HW + 60], ['루돌프', d.deco.rudolph, HW + 90], ['선물 썰매', d.deco.giftsled, HW + 70], ...(d.deco.gifts || []).map((g, i) => ['선물 상자' + (i + 1), g, HW + 40])];
    list.forEach(([n, p, min]) => { if (p && near(p) < min) errs.push(n + '이(가) 주행 경계에 너무 가까움(' + near(p).toFixed(0) + ' < ' + min + ')'); });
    if (d.deco.big && near(d.deco.big) < Math.max(...(d.deco.lake || [300, 150])) + HW) errs.push('호수가 길에 닿을 수 있음(' + near(d.deco.big).toFixed(0) + ')'); }
  errs.forEach(e => console.log('    - ' + e)); if (errs.length) fail = 1;
}
process.exit(fail);
