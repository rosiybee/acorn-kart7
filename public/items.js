// v6 아이템 규칙 (서버 판정 + 클라이언트 표시용 상수). physics.js 처럼 브라우저/서버/테스트가 같은 파일을 씁니다.
//  - 아이템 상자(맵의 track.boxes)는 서버가 켜짐/꺼짐을 관리하고, 주운 사람에게 순위에 맞는 아이템을 줍니다. (앞선 사람은 약한 것, 뒤처진 사람은 센 것)
//  - 사용 시: 보호막은 본인에게, 잼 함정은 뒤에 떨어지고, 도토리 폭탄은 앞으로 날아가 맞은 카트를 돌립니다(살짝 유도).
//  - 맞은 쪽에는 `ihit`(충돌의 hit 와 같은 e 형식)이 가서 클라이언트가 applyHit 으로 처리합니다.
const ITEMS = {
  jam: { emoji: '🍓', name: '잼 함정' },
  shield: { emoji: '🫧', name: '보호막' },
  bomb: { emoji: '💥', name: '도토리 폭탄' },
  cloud: { emoji: '🌫️', name: '먹구름' },            // 바로 앞 차(1등이면 뒤차) 화면을 잠깐 흐리게
  swap: { emoji: '🔁', name: '자리 바꾸기' },         // 바로 앞 차와 위치를 맞바꿈 (1등이면 부스터로 대체)
};
const IT = {
  BOX_RESPAWN: 15000,       // 상자가 다시 생기는 시간(ms)
  PICK_R: 62,               // 상자 줍는 거리(클라이언트 기준) — 서버는 보고 지연을 감안해 2배까지 인정
  TRAP_R: 46, TRAP_LIFE: 25000, TRAP_IMMUNE: 1200,    // 함정: 반지름 / 유지 시간 / 놓은 사람은 이 시간 동안 안 걸림
  BOMB_R: 52, BOMB_SPEED: 820, BOMB_LIFE: 1800, BOMB_HOME: 2.4,   // 폭탄: 맞는 반지름 / 속도 / 날아가는 시간 / 유도 세기(rad/s)
  SHIELD_MS: 5000, CLOUD_MS: 3500, SPIN_SLOW: .35,
  // [잼, 보호막, 폭탄, 먹구름, 자리바꾸기] 확률 가중치: 1등일 때 / 꼴등일 때 (중간 순위는 그 사이)
  W_FRONT: [32, 28, 5, 25, 0], W_BACK: [8, 8, 36, 8, 32],
  KEYS: ['jam', 'shield', 'bomb', 'cloud', 'swap'],
};
// rf: 0(1등) ~ 1(꼴등). rnd: 0~1 난수 함수(테스트에서 고정 가능)
function rollItem(rf, rnd) {
  const w = IT.W_FRONT.map((a, i) => a + (IT.W_BACK[i] - a) * rf), sum = w.reduce((p, c) => p + c, 0); let r = (rnd ? rnd() : Math.random()) * sum;
  for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return IT.KEYS[i]; }
  return IT.KEYS[0];
}

// 서버 쪽 아이템 월드: 상자 상태 + 날아다니는/놓인 물체
function ItemWorld(track, rnd) {
  rnd = rnd || Math.random;
  const boxes = track.boxes.map(b => ({ id: b.id, x: b.x, y: b.y, on: true, at: 0 })), objs = new Map(); let oid = 0, last = 0;
  const flags = () => boxes.map(b => b.on ? 1 : 0);

  // 상자 줍기: 켜져 있고 가까우며 이미 아이템이 없을 때만 → 아이템 이름 반환(없으면 null)
  function pickup(pl, boxId, pos, now, rf) {
    const b = boxes[boxId | 0]; if (!b || !b.on || pl.item) return null;
    if (Math.hypot(pos.x - b.x, pos.y - b.y) > IT.PICK_R * 2.4) return null;
    b.on = false; b.at = now; pl.item = rollItem(rf, rnd); return pl.item;
  }
  // 아이템 사용: st 는 서버가 예측한 그 카트의 {x,y,a,vx,vy}. 이벤트 배열 반환
  // 보호막이 공격(폭탄/함정/먹구름/자리바꾸기)을 막았을 때: 보호막만 깨짐
  function breakShield(pl, ev) { pl.shieldUntil = 0; ev.push({ t: 'ev', k: 'shbreak', id: pl.id }); }
  // ctx(선택): { bodies: 서버가 예측한 모든 카트 위치, players: 순위 계산용 플레이어 목록(p=진행도) }
  function use(pl, st, now, ctx) {
    const it = pl.item; if (!it || !st) return [];
    pl.item = null; const c = Math.cos(st.a), s = Math.sin(st.a), ev = [];
    const bodies = (ctx && ctx.bodies) || [], bodyOf = id => bodies.find(b => b.id === id);
    const order = ((ctx && ctx.players) || []).filter(q => !q.fin && !q.spec && (q.id === pl.id || bodyOf(q.id))).sort((a, b) => (b.p || 0) - (a.p || 0)), mi = order.findIndex(q => q.id === pl.id);
    const ahead = mi > 0 ? order[mi - 1] : null, behind = mi >= 0 && mi < order.length - 1 ? order[mi + 1] : null;
    const hurt = tg => {   // 상대에게 거는 효과: 보호막이 있으면 보호막만 깨짐. true 면 효과 적용 가능
      if (tg.shieldUntil > now) { breakShield(tg, ev); return false; } return true; };
    const useShield = () => { pl.shieldUntil = now + IT.SHIELD_MS; ev.push({ t: 'ev', k: 'shield', id: pl.id, ms: IT.SHIELD_MS }); };   // 대상이 없을 때도 보호막으로 대체
    if (it === 'cloud') { const tg = ahead || behind; if (!tg) useShield(); else if (hurt(tg)) ev.push({ t: 'ev', k: 'cloud', id: tg.id, by: pl.id, ms: IT.CLOUD_MS }); }
    else if (it === 'swap') {
      const bb = ahead && bodyOf(ahead.id);
      if (!bb) useShield();
      else if (hurt(ahead)) { const r = v => Math.round(v), pk = (b, p) => ({ x: r(b.x), y: r(b.y), a: +b.a.toFixed(2), vx: r(b.vx || 0), vy: r(b.vy || 0), p: p || 0 }); ev.push({ t: 'ev', k: 'swap', id: pl.id, to: ahead.id, a: pk(st, pl.p), b: pk(bb, ahead.p) }); }
    }
    else if (it === 'shield') useShield();
    else if (it === 'jam') { const o = { id: ++oid, k: 'jam', x: st.x - c * 52, y: st.y - s * 52, vx: 0, vy: 0, owner: pl.id, t0: now }; objs.set(o.id, o); ev.push({ t: 'obj', id: o.id, k: 'jam', x: Math.round(o.x), y: Math.round(o.y), owner: pl.id }); }
    else if (it === 'bomb') { const sp = IT.BOMB_SPEED + Math.max(0, st.vx * c + st.vy * s), o = { id: ++oid, k: 'bomb', x: st.x + c * 72, y: st.y + s * 72, vx: c * sp, vy: s * sp, owner: pl.id, t0: now }; objs.set(o.id, o); ev.push({ t: 'obj', id: o.id, k: 'bomb', x: Math.round(o.x), y: Math.round(o.y), vx: Math.round(o.vx), vy: Math.round(o.vy), owner: pl.id }); }
    return ev;
  }
  // bodies: [{id,x,y,vx,vy}] (서버가 예측한 현재 카트 위치), players: id → player(보호막 정보)
  function tick(now, bodies, players) {   // (bodies 는 breakShield 에서도 사용)
    const ev = [], dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    for (const b of boxes) if (!b.on && now - b.at >= IT.BOX_RESPAWN) { b.on = true; ev.push({ t: 'box', id: b.id, on: 1 }); }
    for (const o of [...objs.values()]) {
      const age = now - o.t0;
      if (o.k === 'bomb') {
        // 앞쪽 35° 안의 가장 가까운 상대 쪽으로 살짝 꺾임
        const sp = Math.hypot(o.vx, o.vy) || 1, hx = o.vx / sp, hy = o.vy / sp; let tg = null, td = 380;
        for (const bd of bodies) { if (bd.id === o.owner) continue; const dx = bd.x - o.x, dy = bd.y - o.y, d = Math.hypot(dx, dy); if (d < td && (dx * hx + dy * hy) / (d || 1) > .82) { td = d; tg = [dx / d, dy / d]; } }
        if (tg) { const cr = hx * tg[1] - hy * tg[0], tr = Math.max(-1, Math.min(1, cr * 3)) * IT.BOMB_HOME * dt, cs = Math.cos(tr), sn = Math.sin(tr); o.vx = (hx * cs - hy * sn) * sp; o.vy = (hx * sn + hy * cs) * sp; }
        o.x += o.vx * dt; o.y += o.vy * dt;
      }
      const R = o.k === 'bomb' ? IT.BOMB_R : IT.TRAP_R, life = o.k === 'bomb' ? IT.BOMB_LIFE : IT.TRAP_LIFE;
      let hit = null;
      for (const bd of bodies) {
        if (o.k === 'jam' && bd.id === o.owner && age < IT.TRAP_IMMUNE) continue; if (o.k === 'bomb' && bd.id === o.owner) continue;
        if (Math.hypot(bd.x - o.x, bd.y - o.y) < R + 22) { hit = bd; break; }
      }
      if (hit) {
        objs.delete(o.id); const pl = players.get(hit.id);
        if (pl && pl.shieldUntil > now) { ev.push({ t: 'objx', id: o.id, x: Math.round(o.x), y: Math.round(o.y), by: hit.id, sh: 1 }); breakShield(pl, ev); }
        else {
          const n = Math.hypot(o.vx, o.vy) || 1, dir = rnd() < .5 ? -1 : 1;
          ev.push({ t: 'objx', id: o.id, x: Math.round(o.x), y: Math.round(o.y), by: hit.id },
            o.k === 'bomb' ? { t: 'ihit', id: hit.id, by: o.owner, k: 'bomb', jx: Math.round(o.vx / n * 460), jy: Math.round(o.vy / n * 460), dw: dir * 2.5, roll: 3, dir, x: Math.round(o.x), y: Math.round(o.y) }
              : { t: 'ihit', id: hit.id, by: o.owner, k: 'jam', jx: 0, jy: 0, dw: 0, roll: 4, dir, x: Math.round(o.x), y: Math.round(o.y) });
        }
      } else if (age > life) { objs.delete(o.id); ev.push({ t: 'objx', id: o.id, x: Math.round(o.x), y: Math.round(o.y), gone: 1 }); }
    }
    return ev;
  }
  const snapshot = () => ({ boxes: flags(), objs: [...objs.values()].map(o => ({ id: o.id, k: o.k, x: Math.round(o.x), y: Math.round(o.y), vx: Math.round(o.vx), vy: Math.round(o.vy), owner: o.owner })) });
  return { pickup, use, tick, snapshot, boxes, objs };
}
if (typeof module !== 'undefined') module.exports = { ITEMS, IT, rollItem, ItemWorld };
