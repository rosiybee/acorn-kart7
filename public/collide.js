// 카트 충돌 판정 (서버 전용 / 테스트에서도 사용)
// 각 클라이언트가 20Hz로 보고한 위치·속도에 아직 반영되지 않은 충격(pend)을 더해 지금 위치를 예측하고,
// 캡슐이 닿는 순간을 서버가 '한 번만' 확정해서 관련 카트 모두에게 알립니다. 클라이언트는 다음 보고에 ack(적용한 마지막 seq)를 실어 보냅니다.
// 충격은 즉시 예측 상태에 반영되므로 같은 틱 안에서 B→C→D처럼 이어지는 연쇄 접촉도 바로 처리됩니다.
const { COLP, contactCaps, kartMass } = require('./physics.js');

function Collider() {
  const bodies = new Map(), pairs = new Map(); let seq = 0;
  const cl = (v, m) => Math.max(-m, Math.min(m, +v || 0)), r1 = v => Math.round(v * 10) / 10;

  function report(id, r, now) {
    const b = bodies.get(id) || { id, pend: [], gen: 0, genT: -1e9, skin: null };
    if (r.skin) b.skin = r.skin;
    b.r = { x: cl(r.x, 3000), y: cl(r.y, 3000), a: +r.a || 0, vx: cl(r.vx, 900), vy: cl(r.vy, 900), kx: cl(r.kx, 900), ky: cl(r.ky, 900), bo: r.bo ? 1 : 0, t: now };
    const ack = r.ack | 0; b.pend = b.pend.filter(e => e.seq > ack && now - e.t < 700);
    bodies.set(id, b);
  }
  function remove(id) { bodies.delete(id); for (const k of [...pairs.keys()]) if (k.split('_').includes(String(id))) pairs.delete(k); }

  // 마지막 보고 + 아직 클라이언트가 반영 못 한 충격 → 지금 위치/속도 예측
  function pred(b, now) {
    const r = b.r, age = Math.min(.25, Math.max(0, (now - r.t) / 1000));
    let vx = r.vx + r.kx, vy = r.vy + r.ky, x = r.x + vx * age, y = r.y + vy * age;
    for (const e of b.pend) { const q = Math.min(.25, Math.max(0, (now - Math.max(e.t, r.t)) / 1000)); vx += e.jx; vy += e.jy; x += e.jx * q; y += e.jy * q; }
    return { x, y, a: r.a, skin: b.skin, vx, vy, bo: r.bo };
  }
  const part = (k, tx, ty) => { const f = tx * Math.cos(k.a) + ty * Math.sin(k.a); return f > .6 ? 'front' : f < -.6 ? 'rear' : 'side'; };

  function resolve(a, b, A, B, c, s, now, key) {
    const mA = kartMass(A), mB = kartMass(B), nx = c.nx, ny = c.ny;
    const attA = -(A.vx * nx + A.vy * ny) >= (B.vx * nx + B.vy * ny), att = attA ? a : b, vic = attA ? b : a;
    const gen = now - att.genT < 500 ? att.gen : 0, f = Math.pow(COLP.chainDecay, gen);        // 연쇄로 전달될수록 약해짐
    const e = s < 60 ? COLP.eSoft : COLP.eSoft + (COLP.eHard - COLP.eSoft) * Math.min(1, (s - 60) / 340);   // 약하면 거의 안 튕기고 세면 크게 튕김
    const p1x = c.px - A.x, p1y = c.py - A.y, p2x = c.px - B.x, p2y = c.py - B.y, rvx = A.vx - B.vx, rvy = A.vy - B.vy, qx = -ny, qy = nx;
    const cn1 = p1x * ny - p1y * nx, cn2 = p2x * ny - p2y * nx;
    const kn = 1 / mA + 1 / mB + COLP.spin * (cn1 * cn1 / (mA * c.I1) + cn2 * cn2 / (mB * c.I2));
    const j = (1 + e) * s / kn, vt = rvx * qx + rvy * qy;
    const ct1 = p1x * qy - p1y * qx, ct2 = p2x * qy - p2y * qx, kt = 1 / mA + 1 / mB + COLP.spin * (ct1 * ct1 / (mA * c.I1) + ct2 * ct2 / (mB * c.I2));
    const jt = Math.max(-COLP.mu * j, Math.min(COLP.mu * j, -vt / kt));
    const Jx = (nx * j + qx * jt) * f, Jy = (ny * j + qy * jt) * f;
    let dA = [Jx / mA, Jy / mA], dB = [-Jx / mB, -Jy / mB];
    const pA = part(A, -nx, -ny), pB = part(B, nx, ny), headOn = pA === 'front' && pB === 'front';
    if (s > COLP.recoilFrom) {
      const k = Math.min(1, (s - COLP.recoilFrom) / 200);
      if (headOn) { const rec = .2 * k * s * f; dA[0] += nx * rec; dA[1] += ny * rec; dB[0] -= nx * rec; dB[1] -= ny * rec; }   // 정면으로 맞부딪치면 둘 다 반대로 튕김
      else { const rec = .22 * k * s * f; if (attA) { dA[0] += nx * rec; dA[1] += ny * rec; } else { dB[0] -= nx * rec; dB[1] -= ny * rec; } }   // 아니면 들이받은 쪽만 살짝 뒤로 밀림
    }
    // v5 범퍼카: ① 살짝 닿아도 서로 통! 튕김(bump) ② 부스터로 들이받으면 상대가 더 크게 날아감(ram)
    const bs = COLP.bump * (.4 + .6 * Math.min(1, s / 300)) * f; dA[0] += nx * bs; dA[1] += ny * bs; dB[0] -= nx * bs; dB[1] -= ny * bs;
    const ram = (attA ? A : B).bo && s >= COLP.ramFrom ? COLP.ram : 1; if (ram > 1) { const vd = attA ? dB : dA; vd[0] *= ram; vd[1] *= ram; }
    for (const d of [dA, dB]) { const m = Math.hypot(d[0], d[1]); const cap = (headOn ? COLP.maxDv * 1.4 : COLP.maxDv) * (ram > 1 ? ram : 1); if (m > cap) { d[0] *= cap / m; d[1] *= cap / m; } }
    const torque = (p, Jxx, Jyy, m, I) => COLP.spin * (p[0] * Jyy - p[1] * Jxx) / (m * I) * f;
    let dwA = torque([p1x, p1y], Jx, Jy, mA, c.I1), dwB = torque([p2x, p2y], -Jx, -Jy, mB, c.I2);
    const sq = ++seq;
    const mk = (body, K, dv, dw, pt, victim) => {
      let roll = 0;
      if (victim) { if (s >= COLP.shake) roll = 1; if (pt === 'rear' && s >= COLP.wheelie) roll = 2; if (pt === 'side' && s >= COLP.roll) roll = 3; }
      else if (s >= 150) roll = 1;
      if (roll === 3) dw *= .3;
      const sv = [-Math.sin(K.a), Math.cos(K.a)], dir = dv[0] * sv[0] + dv[1] * sv[1] >= 0 ? 1 : -1;
      body.pend.push({ seq: sq, jx: dv[0], jy: dv[1], t: now });
      return { id: body.id, jx: r1(dv[0]), jy: r1(dv[1]), dw: Math.round(dw * 100) / 100, roll, dir, part: pt };
    };
    const ev = [mk(a, A, dA, dwA, pA, !attA), mk(b, B, dB, dwB, pB, attA)];
    vic.gen = gen + 1; vic.genT = now;
    pairs.set(key, { t: now, inContact: true });
    return { seq: sq, a: a.id, b: b.id, s: Math.round(s), px: Math.round(c.px), py: Math.round(c.py), att: att.id, ev };
  }

  function tick(now) {
    const list = [...bodies.values()].filter(b => b.r && b.skin), out = [], touching = new Set();
    for (let guard = 0; guard < 16; guard++) {
      const P = list.map(b => pred(b, now)); let found = false;
      for (let i = 0; i < list.length && !found; i++) for (let j = i + 1; j < list.length; j++) {
        const A = P[i], B = P[j]; if (Math.hypot(A.x - B.x, A.y - B.y) > 150) continue;
        const c = contactCaps(A, B); if (!c) continue;
        const key = Math.min(list[i].id, list[j].id) + '_' + Math.max(list[i].id, list[j].id); touching.add(key);
        const s = -((A.vx - B.vx) * c.nx + (A.vy - B.vy) * c.ny); if (s < COLP.minS) continue;
        const st = pairs.get(key);
        if (st && (now - st.t < COLP.cooldown || (st.inContact && s < COLP.rearmS))) continue;    // 겹쳐 있는 동안 충격이 반복되지 않게
        out.push(resolve(list[i], list[j], A, B, c, s, now, key)); found = true; break;
      }
      if (!found) break;
    }
    for (const [k, st] of pairs) st.inContact = touching.has(k);
    return out;
  }
  // 아이템 판정용: 지금 시점의 예측 위치/속도
  const snap = now => [...bodies.values()].filter(b => b.r && b.skin).map(b => { const q = pred(b, now); return { id: b.id, x: q.x, y: q.y, a: q.a, vx: q.vx, vy: q.vy }; });
  return { report, remove, tick, snap };
}
if (typeof module !== 'undefined') module.exports = { Collider };
