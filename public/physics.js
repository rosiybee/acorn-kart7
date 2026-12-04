// 공용 물리 (브라우저 / 서버 / 점검 도구가 같은 파일을 씁니다)
//  - 트랙 기하(makeTrack), 풀숲 판정(offRoad), 카트 한 대의 주행(kartStep), 충돌 충격 적용(applyHit), 캡슐 충돌 모양(contactCaps)
//  - 숫자(속도/가속 등)를 바꿀 땐 이 파일 한 곳만 고치면 클라이언트·서버·테스트가 함께 따라갑니다.
const PHYS = {
  HW: 104,                       // 길 반폭
  LAPS: 3,
  X0: -660, X1: 1700, Y0: -1130, Y1: 120,   // 카트가 나갈 수 있는 월드 경계
  ROLL_DUR: [0, .4, .55, .9, .85],    // 충돌 연출 시간: 1=흔들림 2=앞바퀴 들썩 3=옆으로 한 바퀴 구르기 4=빙글 스핀(잼 함정) — 3·4는 이 동안 조작 불가
  DRIFT_T: [.7, 1.5, 2.4],       // v6 드리프트 단계(파랑/주황/분홍 불꽃)에 필요한 드리프트 시간(초)
  MT: [.45, .9, 1.5],            // 드리프트를 풀 때 받는 미니터보 시간(초): 파랑/주황/분홍
  KNOCK_DECAY: 2.8,              // 충돌로 생긴 밀림 속도가 줄어드는 세기(초당). 조향/주행 보조의 영향을 받지 않음
};
// 카트별 캡슐: 가운데 선분(앞뒤 ±hl) + 반지름 cr, I=회전 관성. (v3의 KD 모양 × 1.6 배율에서 계산한 값)
const CAPS = {
  acorn: { hl: 10.64, cr: 27.36, I: 730.9 }, strawberry: { hl: 9.2, cr: 28.8, I: 757.8 }, teacup: { hl: 2.44, cr: 31, I: 693.1 },
  mushroom: { hl: 7, cr: 31, I: 801.7 }, lemon: { hl: 13.52, cr: 24.48, I: 681.1 }, blueberry: { hl: 3.96, cr: 31, I: 727.7 },
};
// 충돌 튜닝 (서버가 사용)
const COLP = { eSoft: .45, eHard: .95, mu: .35, spin: .9, maxSpin: 7, minS: 25, rearmS: 70, cooldown: 250,
  shake: 45, wheelie: 130, roll: 260, recoilFrom: 160, chainDecay: .8, maxDv: 760,
  // v5 범퍼카: 가벼운 접촉도 서로 튕겨 나가는 최소 반동(bump), 부스터로 들이받으면 상대가 더 크게 날아감(ram), 들이받은 쪽이 얻는 부스터 게이지(ramGauge)
  bump: 130, ram: 1.4, ramFrom: 90, ramGauge: .2 };

function spline(P, per) {
  const n = P.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(j => .5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  return o;
}

function makeTrack(def) {
  const T = spline(def.cp, def.per || 24), N = T.length;
  let L = 0; for (let i = 0; i < N; i++) L += Math.hypot(T[(i + 1) % N][0] - T[i][0], T[(i + 1) % N][1] - T[i][1]);
  const tan = i => { const a = T[(i + 1) % N], b = T[(i - 1 + N) % N], x = a[0] - b[0], y = a[1] - b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  // p(진행도)는 직전 위치 근처 ±12 샘플만 보고 이어서 계산합니다. 풀숲에서 놀다가 돌아와도 끊기지 않게, 길에서 멀어져도 진행도는 그대로 이어집니다.
  // 도로까지의 거리(dist)는 멀리 밀려났을 때 전체에서 찾습니다.
  const locate = k => {
    let best = 1e18, bi = k.idx;
    for (let d = -12; d <= 12; d++) { const i = (k.idx + d + N) % N, dx = k.x - T[i][0], dy = k.y - T[i][1], dd = dx * dx + dy * dy; if (dd < best) { best = dd; bi = i; } }
    let dl = bi - k.idx; if (dl > N / 2) dl -= N; if (dl < -N / 2) dl += N; k.p += dl; k.idx = bi;
    let gi = bi;
    if (best > PHYS.HW * PHYS.HW * .8) for (let i = 0; i < N; i++) { const dx = k.x - T[i][0], dy = k.y - T[i][1], dd = dx * dx + dy * dy; if (dd < best) { best = dd; gi = i; } }
    k.dist = Math.sqrt(best);
  };
  // v6 맵별 장치: def.pads=[[진행비율,옆오프셋],..] 부스트 패드 · def.zones=[[비율,옆,반지름,'jam'|'snow'],..] 미끄럼/눈더미 · def.boxes=[비율,..] 아이템 상자 줄(길 위 3개씩)
  const at = (f, lat) => { const i = ((Math.round(f * N) % N) + N) % N, t = tan(i); return { x: T[i][0] - t[1] * lat, y: T[i][1] + t[0] * lat, tx: t[0], ty: t[1], i }; };
  const pads = (def.pads || []).map(([f, lat]) => at(f, lat || 0)), zones = (def.zones || []).map(([f, lat, r, type]) => ({ ...at(f, lat || 0), r, type }));
  const boxes = []; (def.boxes || [.08, .22, .36, .5, .64, .78, .92]).forEach((f, row) => [-62, 0, 62].forEach((lat, j) => boxes.push({ ...at(f, lat), id: row * 3 + j })));
  return { T, N, SP: L / N, tan, locate, def, pads, zones, boxes };
}

// 0 = 도로 / 1 = 풀숲 한가운데. 길 가장자리를 벗어난 34px 구간에서 부드럽게 늘어납니다 (바퀴만 걸치면 조금, 완전히 나가면 최대)
function offRoad(d) { const x = Math.max(0, Math.min(1, (d - PHYS.HW) / 34)); return x * x * (3 - 2 * x); }
const kartMass = k => (k.boost > 0 || k.bo) ? 1.5 : 1;

const driftStage = t => t >= PHYS.DRIFT_T[2] ? 3 : t >= PHYS.DRIFT_T[1] ? 2 : t >= PHYS.DRIFT_T[0] ? 1 : 0;   // 0=불꽃 없음 1=파랑 2=주황 3=분홍
// 카트 한 대를 dt초 진행. 길 위의 속도/조작감은 v3와 같고, 풀숲(g>0)과 충돌 밀림(kx,ky)·구르기(roll)만 추가됨.
function kartStep(k, inp, dt, tr) {
  const HW = PHYS.HW, rolling = !!k.roll && k.roll.type >= 3, ctl = !!inp.go && !rolling, assist = inp.assist | 0;
  if (k.roll) { k.roll.t += dt; if (k.roll.t >= k.roll.dur) k.roll = null; }
  const up = ctl && inp.up, dn = ctl && inp.down, st = ctl ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
  const f0 = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a), sp = Math.abs(f0);
  const wasDrift = k.drift;
  if (ctl && inp.shift && st && sp > 120 && !k.drift) k.drift = st;
  if (!ctl || !inp.shift || sp < 80) k.drift = 0;
  // v6 드리프트 단계: 오래 끌수록 파랑→주황→분홍 불꽃, 드리프트를 풀면 단계에 맞는 미니터보
  if (k.drift) k.dtm = (k.dtm || 0) + dt;
  else { if (wasDrift) { const sg = driftStage(k.dtm || 0); if (sg > 0 && !rolling) { k.boost = Math.max(k.boost || 0, PHYS.MT[sg - 1]); k.mtFx = sg; } } k.dtm = 0; }
  const dtg = st - (k.steer || 0); k.steer = assist ? (k.steer || 0) + Math.sign(dtg) * Math.min(Math.abs(dtg), (st ? 6 : 9) * dt) : st;
  const fs = Math.max(-1, Math.min(1, f0 / 90)), fe = up ? fs : (f0 < -5 ? Math.min(fs, -.5) : Math.max(fs, .5));   // 가속키를 안 누른 채 멈춰 있을 때만, 방향키로 제자리 회전 (가속하며 돌 때는 v3와 완전히 같음)
  let rate = 2.7 * k.steer * fe * (1 - .1 * Math.min(1, sp / 680));
  if (k.drift) { rate = 2.2 * (k.drift + .55 * k.steer) * (1 - .2 * Math.min(1, sp / 680)); k.gauge = Math.min(1, (k.gauge || 0) + dt / 1.0); }
  k.a += (rate + (k.w || 0)) * dt; k.w = (k.w || 0) * Math.exp(-5 * dt);          // w: 충돌로 생긴 차체 회전
  const c = Math.cos(k.a), s = Math.sin(k.a);
  let vf = k.vx * c + k.vy * s, vl = -k.vx * s + k.vy * c;
  const g = offRoad(k.dist || 0);
  // v6 맵 장치: 부스트 패드(밟으면 부스터) / 잼 웅덩이(미끄럽고 느림) / 눈더미(느림)
  let zs = 1, zslip = 0, onPad = 0; k.zone = null;
  for (const pd of tr.pads || []) { const dx = k.x - pd.x, dy = k.y - pd.y, al = dx * pd.tx + dy * pd.ty, ac = -dx * pd.ty + dy * pd.tx; if (Math.abs(al) < 80 && Math.abs(ac) < 86) { onPad = 1; break; } }
  if (onPad) { if (!k.onPad) k.padFx = 1; k.boost = Math.max(k.boost || 0, .9); } k.onPad = onPad;
  for (const z of tr.zones || []) if (Math.hypot(k.x - z.x, k.y - z.y) < z.r) { k.zone = z.type; if (z.type === 'jam') { zs = Math.min(zs, .8); zslip = 1; } else zs = Math.min(zs, .6); }
  const max = (k.boost > 0 ? 560 : 360) * (1 - .43 * g) * zs, acc = 600 * (1 - .5 * g) * (zs < 1 ? .75 : 1), pull = 6 - 3 * g;   // 풀숲: 최고속도·가속 감소, 최고속도 초과분은 천천히 줄어듦
  if (k.boost > 0) { k.boost -= dt; vf += 1100 * dt; }
  if (up) vf += acc * dt;
  if (dn) vf -= (vf > 0 ? 1000 : 350) * dt;
  if (!up && k.boost <= 0) vf *= Math.exp(-(rolling ? 1.5 : .9) * dt);
  if (vf > max) vf += (max - vf) * Math.min(1, pull * dt);
  vf = Math.max(vf, -160);
  const damp = (k.drift ? 3.2 : 12) * (zslip ? .22 : 1);
  vl *= Math.exp(-damp * dt);
  if (ctl && inp.space && k.gauge >= 1 && k.boost <= 0) { k.boost = 2.0; k.gauge = 0; }
  k.vx = c * vf - s * vl; k.vy = s * vf + c * vl;
  // 충돌 밀림: 조향/접지/주행 보조와 무관하게 자체적으로만 줄어든다 (구르는 동안은 더 오래 미끄러짐)
  const kd = Math.exp(-(rolling ? 1.8 : PHYS.KNOCK_DECAY) * dt); k.kx = (k.kx || 0) * kd; k.ky = (k.ky || 0) * kd;
  k.x += (k.vx + k.kx) * dt; k.y += (k.vy + k.ky) * dt;
  k.x = Math.max(PHYS.X0, Math.min(PHYS.X1, k.x)); k.y = Math.max(PHYS.Y0, Math.min(PHYS.Y1, k.y));
  tr.locate(k);
  if (ctl) {
    const tt = tr.tan(k.idx); let da = Math.atan2(tt[1], tt[0]) - k.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (k.dist > HW * .8) { if (Math.abs(k.steer) < .1) k.a += da * (assist ? 1.2 : .6) * dt; }   // 풀숲에서 길 쪽으로 살살 되돌리되, 방향키를 누르는 동안엔 방해하지 않음
    else if (assist && !k.drift && Math.abs(da) < 1.2 && !(k.steer * da < 0)) k.a += da * (assist > 1 ? 1.6 : .8) * (Math.abs(k.steer) > .1 ? .6 : 1) * dt;
  }
  k.g = offRoad(k.dist || 0); k.dl = k.drift ? 1 + driftStage(k.dtm || 0) : 0; k.bo = k.boost > 0 ? 1 : 0;
}

// 서버가 확정한 충돌 e = {jx,jy,dw,roll,dir} 적용 (jx,jy는 속도 변화량).
// 진행 반대쪽 충격은 주행 속도를 먼저 깎고(들이받은 쪽 급감속), 나머지는 밀림 속도(kx,ky)로 남아 잠깐 유지된다.
function applyHit(k, e) {
  let jx = e.jx, jy = e.jy; const sp = Math.hypot(k.vx, k.vy);
  if (sp > 1) {
    const ux = k.vx / sp, uy = k.vy / sp, al = jx * ux + jy * uy;
    if (al < 0) { const t = Math.max(al, -sp); k.vx += ux * t; k.vy += uy * t; jx -= ux * t; jy -= uy * t; }
    else { k.vx += ux * al * .35; k.vy += uy * al * .35; jx -= ux * al * .35; jy -= uy * al * .35; }
  }
  k.kx = (k.kx || 0) + jx; k.ky = (k.ky || 0) + jy;
  k.w = Math.max(-COLP.maxSpin, Math.min(COLP.maxSpin, (k.w || 0) + (e.dw || 0)));
  if (e.roll && !(k.roll && k.roll.type > e.roll)) k.roll = { type: e.roll, dir: e.dir || 1, t: 0, dur: PHYS.ROLL_DUR[e.roll] };
  if (e.roll >= 3) { k.drift = 0; k.dtm = 0; k.boost = 0; k.bo = 0; }
}

// ── 캡슐 충돌 모양 (v3와 같음) ──
function capOf(k) { const d = CAPS[k.skin] || CAPS.acorn, c = Math.cos(k.a), s = Math.sin(k.a); return { ax: k.x - c * d.hl, ay: k.y - s * d.hl, bx: k.x + c * d.hl, by: k.y + s * d.hl, r: d.cr, I: d.I }; }
function segSeg(a, b) {
  const d1x = a.bx - a.ax, d1y = a.by - a.ay, d2x = b.bx - b.ax, d2y = b.by - b.ay, rx = a.ax - b.ax, ry = a.ay - b.ay;
  const A = d1x * d1x + d1y * d1y, E = d2x * d2x + d2y * d2y, F = d2x * rx + d2y * ry, cl = v => v < 0 ? 0 : v > 1 ? 1 : v; let s = 0, t = 0;
  if (A < 1e-6 && E < 1e-6) { } else if (A < 1e-6) t = cl(F / E); else {
    const C = d1x * rx + d1y * ry;
    if (E < 1e-6) s = cl(-C / A); else {
      const Bv = d1x * d2x + d1y * d2y, den = A * E - Bv * Bv; s = den > 1e-6 ? cl((Bv * F - C * E) / den) : 0; t = (Bv * s + F) / E;
      if (t < 0) { t = 0; s = cl(-C / A); } else if (t > 1) { t = 1; s = cl((Bv - C) / A); }
    }
  }
  return [a.ax + d1x * s, a.ay + d1y * s, b.ax + d2x * t, b.ay + d2y * t];
}
// 접촉: n = B→A 방향, pen = 겹친 깊이, (px,py) = 접촉점
function contactCaps(A, B) {
  const ca = capOf(A), cb = capOf(B), [x1, y1, x2, y2] = segSeg(ca, cb); let dx = x1 - x2, dy = y1 - y2, d = Math.hypot(dx, dy);
  const rr = ca.r + cb.r; if (d >= rr) return null;
  if (d < .01) { dx = A.x - B.x; dy = A.y - B.y; d = Math.hypot(dx, dy); if (d < .01) { dx = 1; dy = 0; d = 1; } }
  const nx = dx / d, ny = dy / d; return { nx, ny, pen: rr - Math.max(d, 0), px: x2 + nx * cb.r, py: y2 + ny * cb.r, I1: ca.I, I2: cb.I };
}

if (typeof module !== 'undefined') module.exports = { driftStage, PHYS, CAPS, COLP, spline, makeTrack, offRoad, kartMass, kartStep, applyHit, capOf, contactCaps };
