// v7 서버 기능 통합 테스트 (npm run test:v7): 아이템 줍기/쓰기, 이모지, 새로고침 재접속, 경주 중 관전 입장
const path = require('path'), fs = require('fs'), vm = require('vm'), WS = require('ws');
const { sleep, startServer } = require('./headless.js');
const { makeTrack } = require('../public/physics.js');
const TRACKS = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/maps.js'), 'utf8') + ';TRACKS');
const DIR = path.join(__dirname, '..'), PORT = 4000 + Math.floor(Math.random() * 20000);
let fails = 0; const ok = (c, m, d) => { console.log((c ? '  ✅ ' : '  ❌ ') + m + (d ? '  — ' + d : '')); if (!c) fails++; };
const tr = makeTrack(TRACKS.forest);
function client(name, room, raw) {
  const ws = new WS('ws://localhost:' + PORT), c = { ws, got: [], name }; c.send = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
  ws.on('message', d => { const m = JSON.parse(d); c.got.push(m); if (m.t === 'hi') { c.id = m.id; c.tok = m.tok; c.room = m.room; } });
  c.opened = new Promise(r => ws.on('open', () => { if (!raw) c.send(room ? { t: 'join', room, name } : { t: 'create', name }); r(); }));
  c.has = t => c.got.filter(m => m.t === t); return c;
}
(async () => {
  const srv = await startServer(DIR, PORT), all = [];
  try {
    const A = client('A'); all.push(A); await A.opened; await sleep(300);
    const code = A.room, B = client('B', code); all.push(B); await B.opened; await sleep(300);
    A.send({ t: 'vote', map: 'forest' }); B.send({ t: 'vote', map: 'forest' }); await sleep(200);
    A.send({ t: 'start' }); await sleep(5200);
    ok(A.has('start').length === 1 && A.has('start')[0].slots[B.id] != null, '2명으로 경주 시작');
    // ① 아이템 상자 줍기 → 본인에게만 item, 모두에게 box off
    const bx = tr.boxes[1]; A.send({ t: 's', x: bx.x, y: bx.y, a: 0, p: 10, vx: 0, vy: 0, kx: 0, ky: 0 }); await sleep(120);
    A.send({ t: 'pk', b: bx.id }); await sleep(250);
    ok(A.has('item').length === 1 && B.has('item').length === 0, '아이템은 줍은 사람에게만 지급');
    ok(B.got.some(m => m.t === 'box' && m.id === bx.id && m.on === 0), '상자가 모두에게 사라짐(box off)');
    A.send({ t: 'pk', b: bx.id }); await sleep(200); ok(A.has('item').length === 1, '꺼진 상자는 다시 못 줍음');
    A.send({ t: 'pk', b: tr.boxes[10].id }); await sleep(200); ok(A.has('item').length === 1, '멀리 있는 상자는 못 줍음(거리 검증)');
    // ② 아이템 사용
    A.send({ t: 'use' }); await sleep(250);
    const used = A.got.filter(m => m.t === 'ev' || m.t === 'obj');
    ok(used.length >= 1, '아이템 사용이 모두에게 알려짐', used.map(m => m.t + ':' + (m.k || '')).join(','));
    A.send({ t: 'use' }); await sleep(200); ok(A.got.filter(m => m.t === 'ev' || m.t === 'obj').length === used.length, '아이템이 없으면 사용 불가(중복 사용 방지)');
    // ③ 이모지: 범위 밖/연타 차단
    B.send({ t: 'emo', e: 2 }); B.send({ t: 'emo', e: 3 }); B.send({ t: 'emo', e: 99 }); await sleep(250);
    const em = A.has('emo'); ok(em.length === 1 && em[0].e === 2 && em[0].id === B.id, '이모지 1개만 전달(연타·잘못된 번호 차단)');
    // ④ 재접속: 연결을 끊고 같은 토큰으로 복귀
    B.send({ t: 's', x: 100, y: 5, a: 0, p: 20, vx: 0, vy: 0, kx: 0, ky: 0 }); await sleep(150);
    const bid = B.id, btok = B.tok; B.ws.close(); await sleep(400);
    ok(A.has('room').some(m => m.players.some(p => p.id === bid && p.off)), '끊긴 사람은 방에서 바로 사라지지 않고 오프라인 표시');
    const B2 = client('x', null, 1); all.push(B2); await B2.opened; B2.send({ t: 'rejoin', room: code, tok: btok }); await sleep(400);
    const rs = B2.has('resume')[0]; ok(B2.id === bid && rs && rs.me && rs.me.last && Math.abs(rs.me.last.x - 100) < 1, '같은 토큰으로 복귀하면 같은 자리·같은 번호로 이어짐');
    const B3 = client('y', null, 1); all.push(B3); await B3.opened; B3.send({ t: 'rejoin', room: code, tok: 'wrong' }); await sleep(250); ok(B3.has('norejoin').length === 1, '틀린 토큰은 거절');
    // ⑤ 경주 중 입장 = 관전자
    const C = client('C', code); all.push(C); await C.opened; await sleep(400);
    const cr = C.has('resume')[0]; ok(cr && cr.spec === 1, '경주 중 들어온 사람은 관전자로 입장');
    C.send({ t: 's', x: 1, y: 1, a: 0, p: 1, vx: 0, vy: 0, kx: 0, ky: 0 }); C.send({ t: 'pk', b: 0 }); C.send({ t: 'use' }); C.send({ t: 'fin' }); await sleep(250);
    ok(!A.got.some(m => m.t === 's' && m.id === C.id) && C.has('item').length === 0 && !A.has('fin').some(m => m.id === C.id), '관전자는 위치·아이템·완주 처리에 영향 없음');
    // ⑥ 박치기 타이틀: A가 B를 여러 번 들이받으면 결과에 '박치기 대장'
    const sa = (c, x, vx) => c.send({ t: 's', x, y: 5, a: 0, p: 3000, vx, vy: 0, kx: 0, ky: 0 });
    for (let i = 0; i < 6; i++) { sa(B2, 3000, 0); sa(A, 2950, 0); await sleep(500); for (let j = 0; j < 4; j++) { sa(B2, 3040, 0); sa(A, 2985 + j * 8, 450); await sleep(60); } await sleep(300); }
    A.send({ t: 'fin' }); B2.send({ t: 'fin' }); await sleep(500);
    const rs2 = A.has('results').slice(-1)[0]; ok(rs2 && rs2.titles && rs2.titles.some(t => t.id === A.id && /박치기/.test(t.title)), '가장 많이 들이받은 사람에게 타이틀', JSON.stringify(rs2 && rs2.titles));
    A.send({ t: 'reset' }); await sleep(300);
    ok(C.has('room').slice(-1)[0].players.every(p => !p.spec), '다음 판(대기실)부터 관전자도 참가자가 됨');
  } finally { all.forEach(c => { try { c.ws.close(); } catch { } }); srv.kill(); }
  console.log(fails ? '\n❌ 실패 ' + fails + '건' : '\n✅ v7 net test passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
