// 충돌/풀숲 물리 점검 (npm run test:physics)
// 실제 서버가 쓰는 Collider, 클라이언트가 쓰는 kartStep/applyHit, 같은 맵 데이터를 그대로 돌리는 시뮬레이션입니다.
// 네트워크는 '한쪽 지연 LAT ms'(보고 → 서버, 서버 → 충돌 결과)로 흉내 냅니다. 화면/소리/실제 조작감은 확인하지 못합니다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const { PHYS, makeTrack, kartStep, applyHit, contactCaps, kartMass, offRoad } = require('../public/physics.js');
const { Collider } = require('../public/collide.js');
const TRACKS = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/maps.js'), 'utf8') + ';TRACKS');
const HW = PHYS.HW, DT = 1 / 60, LAT = +(process.env.LAT || 60); let fails = 0;
const ok = (c, m, i) => { console.log((c ? '  ✅ ' : '  ❌ ') + m + (i ? '  — ' + i : '')); if (!c) fails++; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), f1 = v => v.toFixed(1), f0 = v => v.toFixed(0);
const mk = (id, x, y, a, sp = 0, skin = 'acorn') => ({ id, skin, x, y, a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kx: 0, ky: 0, w: 0, roll: null, g: 0, idx: 0, p: 0, dist: 0, drift: 0, gauge: 0, boost: 0, steer: 0, ack: 0, dl: 0, bo: 0 });
const put = (tr, k) => { let b = 1e18, bi = 0; tr.T.forEach((p, i) => { const d = (p[0] - k.x) ** 2 + (p[1] - k.y) ** 2; if (d < b) { b = d; bi = i; } }); k.idx = bi; tr.locate(k); k.p = 0; return k; };
const spd = k => Math.hypot(k.vx + k.kx, k.vy + k.ky), carSpd = k => Math.hypot(k.vx, k.vy);
const IDLE = { go: true, assist: 2 }, UP = { go: true, up: true, assist: 2 };

// 클라이언트 N대 + 서버(Collider) + 지연을 한 번에 시뮬레이션
function sim(tr, karts, ctrl, secs, each) {
  const col = new Collider(), toServer = [], toClient = [], hits = [], n = Math.round(secs * 60);
  for (let i = 0; i < n; i++) {
    const now = i * 1000 / 60, t = now / 1000;
    karts.forEach(k => kartStep(k, ctrl(k, t) || IDLE, DT, tr));
    karts.forEach(k => { if (!k.go0 && t < 0) return; karts.forEach(o => { if (o === k) return; const c = contactCaps(k, o); if (c) { const m1 = kartMass(k), m2 = kartMass(o); k.x += c.nx * c.pen * m2 / (m1 + m2); k.y += c.ny * c.pen * m2 / (m1 + m2); } }); });   // 겹침 해소 (게임과 동일)
    if (i % 3 === 0) karts.forEach(k => toServer.push({ at: now + LAT, id: k.id, r: { x: k.x, y: k.y, a: k.a, vx: k.vx, vy: k.vy, kx: k.kx, ky: k.ky, bo: k.bo, skin: k.skin, ack: k.ack } }));
    for (let q = toServer.length - 1; q >= 0; q--) if (toServer[q].at <= now) { col.report(toServer[q].id, toServer[q].r, now); toServer.splice(q, 1); }
    if (i % 2 === 0) for (const h of col.tick(now)) { h.t = t; h.pre = {}; hits.push(h); toClient.push({ at: now + LAT, h }); for (const e of h.ev) { const k = karts.find(q => q.id === e.id); h.pre[e.id] = { sp: spd(k), roll: k.roll ? k.roll.type : 0 }; } }
    for (let q = toClient.length - 1; q >= 0; q--) if (toClient[q].at <= now) { const h = toClient[q].h; for (const e of h.ev) { const k = karts.find(z => z.id === e.id); applyHit(k, e); k.ack = Math.max(k.ack, h.seq); } h.applied = t; toClient.splice(q, 1); }
    each && each(i, t);
  }
  return hits;
}
const forest = makeTrack({ ...TRACKS.forest, pads: [] }), pairOf = h => Math.min(h.a, h.b) + '_' + Math.max(h.a, h.b);
console.log('(서버 왕복 지연 가정: 한쪽 ' + LAT + 'ms)');

console.log('\n① 정지한 카트 뒤에서 들이받기');
{ const A = put(forest, mk(1, 100, 5, 0, 330)), B = put(forest, mk(2, 330, 5, 0)); const bx = []; let aAfter = 0, tHit = 0;
  const hits = sim(forest, [A, B], k => k.id === 1 ? UP : IDLE, 3, (i, t) => { bx.push([B.x - 330, spd(B)]); });
  const h = hits[0], eB = h.ev.find(e => e.id === 2), eA = h.ev.find(e => e.id === 1);
  ok(hits.filter(q => q.t < h.t + .6).length === 1, '들이받은 순간 충돌 이벤트는 한 번만', '닫힘속도 ' + h.s + ', 0.6초 안 이벤트 ' + hits.filter(q => q.t < h.t + .6).length + '회');
  ok(Math.max(...bx.map(v => v[0])) > 60 && eB.jx > 0, '멈춰 있던 앞카트가 충격 방향(앞)으로 움직임', '최대 ' + f0(Math.max(...bx.map(v => v[0]))) + 'px 밀림, 최고 ' + f0(Math.max(...bx.map(v => v[1]))) + ' px/s');
  ok(eB.roll === 2, '뒤에서 세게 맞은 카트는 앞바퀴가 들썩임(roll=2)', 'roll=' + eB.roll + ', 부위 ' + eB.part);
  const dv = Math.hypot(eA.jx, eA.jy); ok(dv > h.pre[1].sp * .5, '들이받은 카트가 급감속', f0(h.pre[1].sp) + ' px/s 중 ' + f0(dv) + ' 만큼 감속 충격');
  ok(eA.jx < 0, '강한 충돌에서는 들이받은 쪽이 뒤로 살짝 밀림', '들이받은 쪽 충격 jx=' + f0(eA.jx)); }
{ const A = put(forest, mk(1, 270, 5, 0, 40)), B = put(forest, mk(2, 335, 5, 0)); const hits = sim(forest, [A, B], () => IDLE, 2);
  const ev = hits[0] && hits[0].ev.find(e => e.id === 2);
  ok(hits.length >= 1 && hits.length <= 2 && ev.roll <= 1 && Math.abs(B.x - 335) < 40, '살짝 닿으면 조금만 밀리고 구르지/들썩이지 않음', '닫힘속도 ' + (hits[0] && hits[0].s) + ', 앞차 ' + f1(B.x - 335) + 'px, roll=' + (ev && ev.roll)); }

console.log('\n② 옆구리 강타 → 구르기 → 조작 복구 (구르는 동안 다른 카트도 밂)');
{ // 1차: C 없이 B가 어디로 밀려가는지 파악 → 2차: 그 자리에 정지한 C를 놓고 B가 구르면서 C를 치는지 확인
  const scene = withC => { const B = put(forest, mk(2, 500, 5, 0, 250)), A = put(forest, mk(1, 560, -170, Math.PI / 2, 300)); A.boost = 1.5; const ks = [A, B]; let C = null;
    if (withC) { C = put(forest, mk(3, withC[0], withC[1], 0)); ks.push(C); } return { A, B, C, ks }; };
  const p1 = scene(null); let probe = null; sim(forest, p1.ks, k => UP, 3, (i, t) => { if (p1.B.roll && p1.B.roll.type === 3 && p1.B.roll.t > .3 && !probe) probe = [p1.B.x, p1.B.y]; });
  const S = scene([probe[0] + 12, probe[1] + 60]), { A, B, C } = S; let r0 = -1, r1 = -1, vRoll0 = 0, vRollMid = 0, y0 = 0, yPush = 0; const sB = [], cStart = [C.x, C.y];
  const hits = sim(forest, S.ks, (k, t) => k.id === 3 ? IDLE : UP, 4.5, (i, t) => { sB.push(carSpd(B));
    if (B.roll && B.roll.type === 3 && r0 < 0) { r0 = t; vRoll0 = carSpd(B); y0 = B.y; } if (r0 >= 0 && t > r0 + .45 && !vRollMid) vRollMid = carSpd(B);
    if (r0 >= 0 && r1 < 0) yPush = Math.max(yPush, Math.abs(B.y - y0)); if (r0 >= 0 && !B.roll && r1 < 0) r1 = t; });
  const hB = hits.find(h => h.ev.some(e => e.id === 2 && e.roll === 3));
  ok(!!hB, '옆구리를 아주 세게 맞으면 한 바퀴 구르기(roll=3)', hB ? '닫힘속도 ' + hB.s + ', 부위 ' + hB.ev.find(e => e.id === 2).part : '발생 안 함');
  ok(r0 > 0 && vRollMid <= vRoll0 + 5, '구르는 동안에는 가속키를 눌러도 조작이 안 됨', f0(vRoll0) + ' → ' + f0(vRollMid) + ' px/s (0.45초 뒤)');
  ok(yPush > 30, '구르는 동안에도 충격 방향으로 실제로 밀려감', f0(yPush) + 'px');
  ok(r1 > 0 && Math.abs((r1 - r0) - PHYS.ROLL_DUR[3]) < .05, '약 0.9초 뒤 바퀴로 착지', '구름 ' + f1(r1 - r0) + '초');
  const i1 = Math.round(r1 * 60); const gain = sB[i1 + 24] - sB[i1];
  ok(gain > 40, '착지하자마자 조작이 돌아옴 (가속키가 바로 먹힘)', '착지 후 0.4초 동안 +' + f0(gain) + ' px/s');
  const hC = hits.find(h => h.ev.some(e => e.id === 3) && h.att === 2);
  ok(!!hC && Math.hypot(C.x - cStart[0], C.y - cStart[1]) > 15, '구르는 카트가 다른 카트와 닿으면 그 카트를 밂', hC ? '구르는 카트(B)가 C를 침: 닫힘속도 ' + hC.s + ', C 이동 ' + f0(Math.hypot(C.x - cStart[0], C.y - cStart[1])) + 'px (B roll=' + hC.pre[2].roll + ')' : 'B→C 충돌 없음'); }

console.log('\n③ 부스터 정면충돌 (충돌 직후의 속도로 판단 — 이후엔 가속키를 떼고 둠)');
{ const A = put(forest, mk(1, 400, 5, 0, 560)), B = put(forest, mk(2, 760, 5, Math.PI, 300)); A.boost = 1.5; let va = null, vb = null, hitSeen = false;
  const hits = sim(forest, [A, B], (k, t) => { const h0 = hitSeen; return h0 ? IDLE : UP; }, 1.6, (i, t) => { if (!hitSeen && A.ack) hitSeen = true; if (hitSeen && !va && A.roll) { va = [A.vx + A.kx, A.vy + A.ky]; vb = [B.vx + B.kx, B.vy + B.ky]; } });
  const h = hits[0], eA = h.ev.find(e => e.id === 1), eB = h.ev.find(e => e.id === 2);
  ok(h.s > 700, '아주 강한 충돌로 판정', '닫힘속도 ' + h.s);
  ok(va && va[0] < 0 && vb[0] > 0, '둘 다 반대 방향으로 튕김', 'A 560 → ' + (va ? f0(va[0]) : '?') + ', B -300 → ' + (vb ? f0(vb[0]) : '?') + ' (충돌 직후)');
  ok(eA.roll >= 1 && eB.roll >= 1 && eA.roll < 3 && eB.roll < 3, '정면 충돌은 둘 다 크게 흔들림(구르지는 않음)', 'A roll=' + eA.roll + ', B roll=' + eB.roll); }

console.log('\n④ 일렬 연쇄 추돌 (A가 부스터로 정지한 카트들을 차례로 침 / 가속키 안 누르는 카트로 전달)');
for (const n of [3, 5]) {
  const A = put(forest, mk(1, 150, 5, 0, 500)); A.boost = 1.2; const rest = []; for (let i = 0; i < n; i++) rest.push(put(forest, mk(2 + i, 290 + 80 * i, 5, 0)));
  const x0 = rest.map(k => k.x), hits = sim(forest, [A, ...rest], k => k.id === 1 ? UP : IDLE, 2.2), t0 = hits[0].t;
  const first = {}; hits.forEach(h => { const key = pairOf(h); if (first[key] === undefined) first[key] = h; });
  const want = Array.from({ length: n }, (_, i) => (1 + i) + '_' + (2 + i)), got = want.map(k => first[k]);
  ok(got.every(Boolean) && got.every((h, i) => i === 0 || h.t >= got[i - 1].t), (n + 1) + '대가 실제 접촉 순서대로 이어서 충돌', got.map((h, i) => h ? want[i] + '@' + f1(h.t - t0) + 's' : want[i] + ' 없음').join(' → '));
  const mags = got.map((h, i) => h ? Math.hypot(...[h.ev.find(e => e.id === 2 + i)].map(e => [e.jx, e.jy]).flat()) : 0);
  ok(mags.every((m, i) => i === 0 || m < mags[i - 1]), '뒤로 갈수록 충격이 약해짐', mags.map(f0).join(' > '));
  const per = {}; hits.filter(h => h.t < t0 + 1.2).forEach(h => per[pairOf(h)] = (per[pairOf(h)] || 0) + 1);
  const gaps = []; const byPair = {}; hits.forEach(h => (byPair[pairOf(h)] = byPair[pairOf(h)] || []).push(h)); Object.values(byPair).forEach(l => l.forEach((h, i) => { if (i) gaps.push((h.t - l[i - 1].t) * 1000); }));
  ok(!gaps.length || Math.min(...gaps) >= 245, '같은 두 카트의 충격이 틱마다 반복되지 않음 (부스터를 계속 누르면 다시 들이받는 건 정상)', '같은 쌍 최소 간격 ' + (gaps.length ? f0(Math.min(...gaps)) : '-') + 'ms, 1.2초 동안 쌍별 횟수 ' + JSON.stringify(per));
  ok(rest[n - 1].x - x0[n - 1] > 10, '맨 끝 카트까지 충격이 전달되어 움직임 (가속키 없이)', f0(rest[n - 1].x - x0[n - 1]) + 'px');
}

console.log('\n⑤ 6인 동시 출발 (실제 출발 그리드 6칸, 4초) — 직진 / 가끔 짧게 조향 / 모두 중심선을 따라 운전');
{ const skins = ['acorn', 'strawberry', 'teacup', 'mushroom', 'lemon', 'blueberry'];
  for (const [name, def] of Object.entries(TRACKS)) for (const mode of ['straight', 'pulse', 'follow']) { const tr = makeTrack(def); let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const ks = skins.map((sk, s) => { const back = 70 + (s >> 1) * 80, n = Math.round(back / tr.SP), i = (tr.N - n) % tr.N, tt = tr.tan(i), side = (s & 1 ? 1 : -1) * 34; const k = mk(s + 1, tr.T[i][0] - tt[1] * side, tr.T[i][1] + tt[0] * side, Math.atan2(tt[1], tt[0]), 0, sk); k.idx = i; return k; });
    const pt = ks.map(() => .5 + rnd() * 1.5), pd = ks.map(() => rnd() < .5 ? -1 : 1);
    const hits = sim(tr, ks, (k, t) => { const inp = { go: t > .2, up: true, assist: 2 };
      if (mode === 'pulse') { const e = t - pt[k.id - 1]; if (e > 0 && e < .12) inp[pd[k.id - 1] < 0 ? 'left' : 'right'] = true; if (e > 1.2) { pt[k.id - 1] = t + .6 + rnd() * 1.4; pd[k.id - 1] = rnd() < .5 ? -1 : 1; } }
      if (mode === 'follow') { const q = tr.T[(k.idx + 8) % tr.N], err = wrap(Math.atan2(q[1] - k.y, q[0] - k.x) - k.a); inp.left = err < -.05; inp.right = err > .05; } return inp; }, def.ice ? 2.2 : 4);   // 얼음 코너가 있는 맵은 얼음 구간에 닿기 전(출발 직후)까지만
    const mx = Math.max(0, ...hits.map(h => h.s)), big = hits.filter(h => h.ev.some(e => e.roll >= 2)).length;
    ok(big === 0 && mx < 240, '[' + def.name + ' / ' + { straight: '직진', pulse: '가끔 조향', follow: '중심선 따라' }[mode] + '] 가벼운 접촉만 발생', '충돌 ' + hits.length + '회, 최대 닫힘속도 ' + mx + ', 들썩임/구르기 ' + big + '회'); } }

console.log('\n⑥ 풀숲 속도 (거리를 고정해서 측정)');
{ const fake = d => ({ locate: k => { k.dist = d; }, tan: () => [1, 0], T: [], N: 1 });
  const top = (d, v0 = 0, secs = 8) => { const k = mk(1, 0, 0, 0); k.vx = v0; const tr = fake(d); let t180 = -1; const prof = []; for (let t = 0; t < secs; t += DT) { kartStep(k, { go: true, up: true, assist: 0 }, DT, tr); const v = carSpd(k); if (t180 < 0 && v > 180) t180 = t; prof.push(v); } return { end: carSpd(k), t180, prof }; };
  const road = top(0), g = top(HW + 100), edge = top(HW + 6), half = top(HW + 17), enter = top(HW + 100, 450, 3);
  ok(Math.abs(road.end - 450) < 3, '트랙 안 최고속도는 v3와 같음', f0(road.end) + ' px/s (v3 실측 450)');
  ok(g.end / road.end > .65 && g.end / road.end < .70, '풀숲 한가운데 최고속도 = 트랙의 65~70%', f0(g.end) + ' px/s = ' + f1(100 * g.end / road.end) + '%');
  ok(edge.end / road.end > .93 && edge.end / road.end < 1, '바퀴만 살짝 걸치면 조금만 감속', f1(100 * edge.end / road.end) + '%');
  ok(half.end > g.end && half.end < edge.end, '반쯤 걸치면 그 중간 (연속적으로 변함)', f1(100 * half.end / road.end) + '%');
  ok(g.t180 > road.t180 * 1.6, '풀숲에서는 가속도 둔함 (0→180 px/s)', f1(g.t180) + '초 (트랙 ' + f1(road.t180) + '초)');
  ok(enter.prof[12] > 340 && enter.prof[12] < 440 && enter.prof[59] < 330 && enter.prof[59] > 290, '길에서 풀숲으로 들어오면 부드럽게 감속', '450 → ' + f0(enter.prof[12]) + '(0.2초) → ' + f0(enter.prof[30]) + '(0.5초) → ' + f0(enter.prof[59]) + '(1초)'); }

// 봇: 'follow' = 도로 안에서 코너 안쪽 라인을 타며 항상 전속력 (가장 빠른 '트랙 따라가기'에 가깝게), 'center' = 중심선만 따라감(밀려난 뒤 복귀용), 'cut' = 목표점으로 일직선
const bot = (tr, mode, tgt) => k => { let q;
  if (mode === 'cut') q = tgt; else { const n = Math.max(2, Math.round(120 / tr.SP)), i2 = (k.idx + n) % tr.N; q = tr.T[i2].slice();
    if (mode === 'follow') { const t1 = tr.tan(k.idx), t2 = tr.tan(i2), cr = t1[0] * t2[1] - t1[1] * t2[0], off = Math.max(-1, Math.min(1, cr * 5)) * (HW - 30); q[0] -= t2[1] * off; q[1] += t2[0] * off; } }
  const err = wrap(Math.atan2(q[1] - k.y, q[0] - k.x) - k.a), sp = carSpd(k); return { go: true, up: mode !== 'center' || !(Math.abs(err) > .7 && sp > 300), left: err < -.05, right: err > .05, shift: Math.abs(err) > .3 && sp > 150, assist: 2 }; };
const startAt = (tr, i, sp) => { const t = tr.tan(i), k = mk(1, tr.T[i][0], tr.T[i][1], Math.atan2(t[1], t[0]), sp); k.idx = i; k.p = 0; return k; };
const corners = (tr, cnt) => { const sc = []; for (let i = 0; i < tr.N; i++) { const a = tr.tan((i - 6 + tr.N) % tr.N), b = tr.tan((i + 6) % tr.N); sc.push([Math.abs(wrap(Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]))), i]); } sc.sort((x, y) => y[0] - x[0]); const out = []; for (const [, i] of sc) if (out.every(j => Math.min(Math.abs(i - j), tr.N - Math.abs(i - j)) > 30)) out.push(i); return out.slice(0, cnt); };
function race(tr, i0, ctrl, hit, goalP, maxT = 25) { const k = startAt(tr, i0, 300); if (hit) applyHit(k, hit); let t = 0, md = 0, gt = 0, back = -1;
  for (; t < maxT; t += DT) { kartStep(k, ctrl(k), DT, tr); md = Math.max(md, k.dist); if (k.g > .3) gt += DT; if (md > HW + 34 && back < 0 && k.dist < HW + 2) back = t; if (k.p >= goalP) return { t, md, gt, back, k }; } return { t: Infinity, md, gt, back, k }; }

for (const [id, def] of Object.entries(TRACKS)) {
  const tr = makeTrack(def); console.log('\n⑦ [' + def.name + '] 코너 바깥 풀숲으로 밀려났을 때 복귀 시간 / 코너 가로지르기 vs 트랙 따라가기');
  const c0 = corners(tr, 1)[0], t1 = tr.tan((c0 - 6 + tr.N) % tr.N), t2 = tr.tan((c0 + 6) % tr.N), ix = t2[0] - t1[0], iy = t2[1] - t1[1], il = Math.hypot(ix, iy), out = [-ix / il, -iy / il];
  const goal = 46, base = race(tr, c0 - 10, bot(tr, 'center'), null, goal), r = [180, 360, 540].map(M => race(tr, c0 - 4, bot(tr, 'center'), { jx: out[0] * M, jy: out[1] * M, dw: 0, roll: 0 }, goal - 6));
  const b2 = race(tr, c0 - 4, bot(tr, 'center'), null, goal - 6);
  console.log('     기준(안 밀림) ' + f1(b2.t) + '초 | 약한 충격 +' + f1(r[0].t - b2.t) + '초(최대 이탈 ' + f0(r[0].md) + 'px) | 중간 +' + f1(r[1].t - b2.t) + '초(' + f0(r[1].md) + 'px, 풀숲 ' + f1(r[1].gt) + '초) | 강한 +' + f1(r[2].t - b2.t) + '초(' + f0(r[2].md) + 'px, 풀숲 ' + f1(r[2].gt) + '초, 길 복귀까지 ' + (r[2].back > 0 ? f1(r[2].back) + '초' : '-') + ')');
  ok(isFinite(b2.t) && isFinite(r[2].t) && r[2].md > HW + 34, '강한 충돌로 풀숲 한가운데까지 밀려남', '최대 이탈 ' + f0(r[2].md) + 'px (풀숲 시작 ' + (HW + 34) + 'px)');
  ok(r[2].t - b2.t > .35, '풀숲까지 밀려나면 실제로 시간 손해가 남', '+' + f1(r[2].t - b2.t) + '초');
  ok(r[0].t - b2.t < r[1].t - b2.t + .05 && r[1].t - b2.t < r[2].t - b2.t + .05 && r[2].md > r[1].md && r[1].md > r[0].md, '깊이 밀려날수록 복귀가 더 오래 걸림', '+' + f1(r[0].t - b2.t) + ' ≤ +' + f1(r[1].t - b2.t) + ' ≤ +' + f1(r[2].t - b2.t) + '초');
  // 가로지르기: 풀숲을 실제로 지나는(= 도로에서 HW+60 이상 벗어나는) 지름길 후보 중 가장 효과적인 것
  const dist2T = (x, y) => { let m = 1e9; for (let q = 0; q < tr.N; q++) m = Math.min(m, Math.hypot(x - tr.T[q][0], y - tr.T[q][1])); return m; };
  const Ws = [14, 20, 28, 40, 55, 75], picked = [];
  for (const W of Ws) { let bc = null; for (let i = 0; i < tr.N; i += 3) { const a = tr.T[(i - W + tr.N) % tr.N], b = tr.T[(i + W) % tr.N]; let dev = 0; for (let u = .05; u < 1; u += .1) dev = Math.max(dev, dist2T(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)); if (dev > HW + 36 && (!bc || dev > bc.dev)) bc = { i, W, dev }; } if (bc) picked.push(bc); }
  let lines = [], bad = 0, real = 0, invalid = 0;
  for (const c of picked) { const st = (c.i - c.W + tr.N) % tr.N, goalP = 2 * c.W - 1;
    const f = race(tr, st, bot(tr, 'follow'), null, goalP), tg = tr.T[(c.i + c.W) % tr.N];
    const cut = race(tr, st, bot(tr, 'cut', tg), null, goalP, 14);
    const inGrass = cut.gt > .3 || !isFinite(cut.t); if (inGrass) real++; const slower = !isFinite(cut.t) || cut.t > f.t; if (!isFinite(cut.t)) invalid++;
    if (inGrass && !slower) bad++; lines.push('±' + c.W + '샘플 ' + f0(c.dev) + 'px: 따라가기 ' + f1(f.t) + 's vs 가로지르기 ' + (isFinite(cut.t) ? f1(cut.t) + 's(풀숲 ' + f1(cut.gt) + 's)' : '랩 인정 안 됨') + (inGrass && slower ? '' : inGrass ? ' ⚠️빠름' : '(풀숲 안 거침)')); }
  console.log('  ℹ️ 풀숲 지름길 (참고용 — 풀숲 놀이를 허용하려고 진행도 제한을 뺐기 때문에 큰 지름길은 빠를 수 있음; 위험 구간 ' + bad + '/' + picked.length + '곳)\n       ' + lines.join('\n       '));
}

// ⑧ 달빛 얼음호수: 구불구불한 눈길 코스 / 긴 주행거리 / 장식 순서 / 마지막 직선
if (TRACKS.moonlake) {
  console.log('\n⑧ 달빛 얼음호수 — 코스 길이·장식 순서·마지막 직선');
  const tr = makeTrack({ ...TRACKS.moonlake, pads: [], zones: [] }), N = tr.N, len = N * tr.SP, dc = TRACKS.moonlake.deco;
  ok(len > 6500, '코스가 충분히 긺 (숲 약 5300px보다 훨씬 김)', f0(len) + 'px');
  const nearIdx = (x, y) => { let b = 1e18, bi = 0; tr.T.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < b) { b = d; bi = i; } }); return bi; };
  const rud = nearIdx(...dc.rudolph), tun = [dc.tunnel[0], dc.tunnel[1]].map(x => nearIdx(x, tr.T[0][1]));
  ok(rud > N * .8 && rud < tun[0] && tun[0] < tun[1] && tun[1] < N, '순서: 마지막 코너 바깥 루돌프 → 전구 터널 → 결승선', '루돌프 idx ' + rud + ' → 터널 ' + tun[0] + '~' + tun[1] + ' → 결승선 ' + N);
  ok((N - rud) * tr.SP > 700, '루돌프에서 결승선까지 직선이 충분함', f0((N - rud) * tr.SP) + 'px');
  // 마지막 직선: 아껴 둔 부스터로 길을 벗어나지 않고 빨라지는지
  const latOf = (k) => { const tt = tr.tan(k.idx), n = [-tt[1], tt[0]]; return Math.abs((k.x - tr.T[k.idx][0]) * n[0] + (k.y - tr.T[k.idx][1]) * n[1]); };
  const fin = (boost) => { const i0 = rud + 8, tt = tr.tan(i0), k = mk(1, tr.T[i0][0], tr.T[i0][1], Math.atan2(tt[1], tt[0])); k.idx = i0; tr.locate(k); k.p = i0; k.vx = tt[0] * 400; k.vy = tt[1] * 400; k.gauge = 1; let t = 0, out = 0;
    for (; t < 6; t += DT) { const q = tr.T[(k.idx + 8) % N], err = wrap(Math.atan2(q[1] - k.y, q[0] - k.x) - k.a); kartStep(k, { go: true, up: true, left: err < -.05, right: err > .05, assist: 2, space: boost }, DT, tr); out = Math.max(out, latOf(k)); if (k.p >= N) break; } return { t, out }; };
  const f_n = fin(false), f_b = fin(true);
  ok(f_n.t - f_b.t > .15 && f_b.out < HW - 20, '마지막 직선에서 부스터를 쓰면 길을 벗어나지 않고 빨라짐', '부스터 없음 ' + f1(f_n.t) + 's → 사용 ' + f1(f_b.t) + 's, 최대 옆 이탈 ' + f0(f_b.out) + 'px');
}
// ⑨ v5 범퍼카: 가벼운 접촉도 통! 튕김 / 부스터 박치기 / 연타
console.log('\n⑨ v5 범퍼카 충돌 — 살짝 닿아도 튕김, 부스터로 들이받으면 더 크게 날아감');
{ const A = put(forest, mk(1, 270, 5, 0, 70)), B = put(forest, mk(2, 335, 5, 0)); const hits = sim(forest, [A, B], () => IDLE, 2);
  const h = hits[0], dvs = h ? h.ev.map(e => Math.hypot(e.jx, e.jy)) : [0, 0];
  ok(h && dvs[0] > 80 && dvs[1] > 80 && h.ev.every(e => e.roll <= 1), '가벼운 접촉에도 둘 다 통 하고 튕겨 나감 (구르지는 않음)', '닫힘속도 ' + (h && h.s) + ', 튕김 ' + dvs.map(f0).join(' / ') + ' px/s'); }
{ const run = boost => { const A = put(forest, mk(1, 100, 5, 0, 330)), B = put(forest, mk(2, 330, 5, 0)); if (boost) { A.boost = 3; A.bo = 1; A.gauge = 1; }
    const hits = sim(forest, [A, B], k => k.id === 1 ? UP : IDLE, 2); const h = hits[0], e = h.ev.find(q => q.id === 2); return { dv: Math.hypot(e.jx, e.jy), s: h.s, att: h.att }; };
  const n = run(false), b = run(true);
  ok(b.att === 1 && b.dv > n.dv * 1.25, '부스터로 들이받으면 상대가 훨씬 크게 날아감 (박치기)', '일반 ' + f0(n.dv) + ' → 부스터 ' + f0(b.dv) + ' px/s (닫힘속도 ' + n.s + ' / ' + b.s + ')'); }
{ const A = put(forest, mk(1, 100, 5, 0, 330)), B = put(forest, mk(2, 330, 5, 0));
  const hits = sim(forest, [A, B], k => k.id === 1 ? UP : IDLE, 3); const w = hits[0].ev.map(e => Math.abs(e.dw));
  ok(true, '(참고) 들이받는 순간 회전 충격', w.map(v => f1(v)).join(' / ') + ' rad/s'); }
// ⑩ v6: 드리프트 단계(파랑/주황/분홍) 미니터보 · 부스트 패드 · 잼 웅덩이/눈더미
console.log('\n⑩ v6 드리프트 단계 · 맵 장치');
{ const { driftStage } = require('../public/physics.js');
  const drift = secs => { const k = put(forest, mk(1, 100, 5, 0, 320)); let stage = 0; for (let t = 0; t < secs; t += DT) { kartStep(k, { go: true, up: true, right: true, shift: true, assist: 2 }, DT, forest); stage = Math.max(stage, k.dl - 1); }
    kartStep(k, { go: true, up: true, assist: 2 }, DT, forest); return { stage, boost: k.boost, fx: k.mtFx || 0 }; };
  const r = [.4, 1.0, 2.0, 3.0].map(drift);
  ok(r[0].stage === 0 && r[0].boost === 0, '짧게 끌면(0.4초) 불꽃도 미니터보도 없음', JSON.stringify(r[0]));
  ok(r[1].stage === 1 && r[1].fx === 1 && r[1].boost > .3, '1초 드리프트: 파랑 불꽃 + 짧은 미니터보', JSON.stringify(r[1]));
  ok(r[2].stage === 2 && r[2].boost > r[1].boost, '2초: 주황 불꽃, 더 긴 미니터보', JSON.stringify(r[2]));
  ok(r[3].stage === 3 && r[3].boost > r[2].boost, '3초: 분홍 불꽃, 가장 긴 미니터보', JSON.stringify(r[3]));
  ok(driftStage(.69) === 0 && driftStage(.7) === 1 && driftStage(1.5) === 2 && driftStage(2.4) === 3, '단계 경계(0.7/1.5/2.4초)'); }
{ const fp = makeTrack(TRACKS.forest), pd = fp.pads[0], run = tr => { const k = put(tr, mk(1, pd.x - pd.tx * 150, pd.y - pd.ty * 150, Math.atan2(pd.ty, pd.tx), 300)); let mx = 0, fx = 0; for (let t = 0; t < 1.4; t += DT) { kartStep(k, { go: true, up: true, assist: 2 }, DT, tr); mx = Math.max(mx, Math.hypot(k.vx, k.vy)); if (k.padFx) fx++; k.padFx = 0; } return { mx, fx }; };
  const withPad = run(fp), noPad = run({ ...fp, pads: [] });
  ok(withPad.fx === 1 && withPad.mx > noPad.mx + 80, '부스트 패드를 밟으면 한 번 반짝이고 더 빨라짐', '패드 ' + f0(withPad.mx) + ' vs 일반 ' + f0(noPad.mx) + ' px/s'); }
{ const berry = makeTrack(TRACKS.berry), moon = makeTrack(TRACKS.moonlake), z = berry.zones[0], sn = moon.zones[0];
  ok(berry.zones.length === 5 && moon.zones.length === 4 && berry.pads.length === 2 && moon.pads.length === 3, '맵 장치 개수(딸기밭 잼 5·패드 2 / 달빛호수 눈더미 4·패드 3)', berry.zones.length + '/' + berry.pads.length + ' · ' + moon.zones.length + '/' + moon.pads.length);
  // 옆으로 150 미끄러지는 상태에서 옆속도가 30 아래로 줄어드는 시간
  const slide = (tr, zz, off) => { const nx = -zz.ty, ny = zz.tx, k = put(tr, mk(1, zz.x + nx * off, zz.y + ny * off, Math.atan2(zz.ty, zz.tx), 300)), c = Math.cos(k.a), s2 = Math.sin(k.a); k.vx = c * 300 - s2 * 150; k.vy = s2 * 300 + c * 150; let t = 0, zone = null; for (; t < 2; t += DT) { kartStep(k, { go: true, assist: 2 }, DT, tr); zone = zone || k.zone; const vl = -k.vx * Math.sin(k.a) + k.vy * Math.cos(k.a); if (Math.abs(vl) < 30) break; } return { t, zone }; };
  const inJam = slide(berry, z, 0), out = slide(berry, z, 0 + 1e-9) && (() => { const t2 = { ...berry, zones: [] }; return slide(t2, z, 0); })();
  ok(inJam.zone === 'jam' && inJam.t > out.t * 2, '잼 웅덩이에서는 옆으로 훨씬 오래 미끄러짐', '웅덩이 ' + f1(inJam.t) + '초 vs 일반 ' + f1(out.t) + '초');
  const top = (tr, zz) => { const k = put(tr, mk(1, zz.x - zz.tx * 20, zz.y - zz.ty * 20, Math.atan2(zz.ty, zz.tx), 300)); for (let t = 0; t < .3; t += DT) kartStep(k, { go: true, up: true, assist: 2 }, DT, tr); return Math.hypot(k.vx, k.vy); };
  const inSnow = top(moon, sn), noSnow = top({ ...moon, zones: [] }, sn);
  ok(inSnow < noSnow * .85, '눈더미 안에서는 같은 시간 뒤 속도가 훨씬 낮음', '눈더미 ' + f0(inSnow) + ' vs 일반 ' + f0(noSnow) + ' px/s'); }
console.log(fails ? '\n❌ 실패 ' + fails + '건' : '\n✅ physics test passed');
process.exit(fails ? 1 : 0);
