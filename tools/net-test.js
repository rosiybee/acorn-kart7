// 실제 서버 + 헤드리스 클라이언트 통합 테스트: node tools/net-test.js
const path = require('path'), WS = require('ws');
const { sleep, startServer, makeClient, performance } = require('./headless.js');
const DIR = path.join(__dirname, '..'), PORT = 4000 + Math.floor(Math.random() * 20000);
let fails = 0; const ok = (c, m, d) => { console.log((c ? '  ✅ ' : '  ❌ ') + m + (d ? '  — ' + d : '')); if (!c) fails++; };
const place = (c, x, y, a, vx, vy) => c.run(`Object.assign(me,{x:${x},y:${y},a:${a},vx:${vx},vy:${vy},kx:0,ky:0,w:0,av:0,roll:null,boost:0});(()=>{let b=1e18,bi=0;T.forEach((p,i)=>{const d=(p[0]-me.x)**2+(p[1]-me.y)**2;if(d<b){b=d;bi=i}});me.idx=bi})()`);
(async () => {
  const srv = await startServer(DIR, PORT), cs = [];
  try {
    const A = makeClient(DIR, PORT, 'A', null, WS); await A.join(); const code = A.run('room.code'); cs.push(A);
    const names = ['B', 'C', 'D', 'E', 'F']; for (const n of names) { const c = makeClient(DIR, PORT, n, code, WS); await c.join(); cs.push(c); }
    console.log('방 ' + code + ', 접속 ' + A.run('room.players.length') + '명'); ok(A.run('room.players.length') === 6, '6명이 초대 링크로 한 방에 입장');
    for (const c of cs.slice(1)) c.run("tx({t:'vote',map:'forest'})"); await sleep(300);   // 방장만 투표 안 한 상태 (테스트 지도는 도토리 숲으로 고정)
    A.els.start.onclick(); await sleep(400);   // 투표 안 한 사람이 있으면 첫 번째 누름은 알림만
    ok((A.stats.recv.needvote || 0) === 1 && cs.slice(1).every(c => !c.stats.recv.needvote) && !A.stats.recv.start, '투표 안 한 사람(방장)에게만 투표 알림이 가고 아직 시작은 안 함', '알림 받은 사람 ' + cs.filter(c => c.stats.recv.needvote).length + '명');
    A.els.start.onclick(); await sleep(300); for (const c of cs) { c.loop(); c.run('goTime=0'); } await sleep(5200);   // 서버 카운트다운(4.5초) 이후부터 충돌 판정
    const [B, C, D] = [cs[1], cs[2], cs[3]];
    // ① 정지한 카트 뒤에서 들이받기: 모든 PC가 같은 hit을 한 번씩 받는지
    cs.forEach((c, i) => place(c, -1500 + i * 500, 2400, 0, 0, 0)); place(A, 200, 5, 0, 330, 0); place(B, 330, 5, 0, 0, 0); cs.slice(2).forEach((c, i) => place(c, 200, 700 + i * 200, 0, 0, 0)); cs.forEach(c => { c.stats.recv.hit = 0; }); A.run('keys={up:1}'); const t0 = performance.now(); let bx = 0;
    while (performance.now() - t0 < 2500) { bx = Math.max(bx, +B.run('me.x') - 330); await sleep(50); } A.run('keys={}');
    const hitCounts = cs.map(c => c.stats.recv.hit || 0);
    ok(bx > 10, '정지한 B가 충격 방향으로 밀려남', Math.round(bx) + 'px');
    ok(hitCounts.every(n => n >= 1 && n <= 6) && new Set(hitCounts).size === 1, '모든 클라이언트가 같은 횟수의 hit을 받음 (매 틱 반복 없음)', 'hit 수 ' + hitCounts.join(','));
    // ② 다른 클라이언트에서 본 B의 위치가 B 자신의 위치와 비슷한지
    const own = +B.run('me.x'), seenBy = +C.run('(remotes.get(2)||{}).x||0'); ok(Math.abs(own - seenBy) < 120, '다른 PC에서 본 B 위치가 실제와 비슷', '차이 ' + Math.round(Math.abs(own - seenBy)) + 'px');
    // ③ 조작된 h 메시지(남을 날려버리기)는 무시되는지
    cs.forEach((c, i) => place(c, -1500 + i * 500, 2400, 0, 0, 0)); await sleep(800);   // 모두 멀리 떼어 놓고 정지시킨 뒤 측정
    const pos = () => [+D.run('me.x'), +D.run('me.y')], mv = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); const p0 = pos(); await sleep(600); const p1 = pos();
    const ws = A.stats.ws; for (const to of [D.run('myId')]) { ws.send(JSON.stringify({ t: 'h', to, jx: 9999, jy: 0 })); ws.send(JSON.stringify({ t: 'h', id: to, jx: 9999, jy: 0, i: 9999 })); } await sleep(600); const p2 = pos();
    ok(mv(p1, p2) < mv(p0, p1) + 5, '남이 보낸 가짜 충격(h) 메시지는 무시됨', '평소 600ms 이동 ' + mv(p0, p1).toFixed(1) + 'px, 가짜 충격 뒤 ' + mv(p1, p2).toFixed(1) + 'px');
    // ④ 이상한 값/과다 전송에도 서버가 살아 있는지
    for (let i = 0; i < 400; i++) ws.send(JSON.stringify({ t: 's', x: 'NaN', y: 1e99, a: null, vx: {}, vy: [] })); ws.send('not json'); await sleep(500);
    ok(srv.exitCode === null && B.stats.ws.readyState === 1, '이상한 입력과 과다 전송 후에도 서버 정상');
  } finally { cs.forEach(c => c.close()); srv.kill(); }
  console.log(fails ? '\n❌ 실패 ' + fails + '건' : '\n✅ net test passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
