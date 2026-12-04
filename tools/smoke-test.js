// 브라우저 없이 game.js를 가짜 DOM 위에서 돌려 보는 간단한 점검 (npm test)
// 확인 범위: 문법/최상위 실행 오류, 모든 맵 로딩·그리기, 방 만들기→대기실→경주→서버 충돌(hit) 반영→구르기→조작 복구→완주/결과 처리.
// 확인 못 하는 것: 실제 화면 모양, 소리, 조작감, 네트워크 지연. (직접 브라우저로 확인 필요)
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '../public/' + f), 'utf8');
const ctx = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {}), set: (t, k, v) => (t[k] = v, true) });
const mkEl = () => ({ classList: { toggle() {}, add() {}, remove() {} }, style: {}, getContext: () => ctx, append() {}, remove() {}, select() {}, blur() {}, focus() {}, value: '', textContent: '' });
const els = {};
Object.assign(global, {
  document: { getElementById: id => els[id] || (els[id] = mkEl()), createElement: () => mkEl(), activeElement: null, execCommand() {} },
  window: global, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {},
  location: { search: '', protocol: 'http:', host: 'localhost:3000', origin: 'http://localhost:3000', hostname: 'localhost', pathname: '/' },
  requestAnimationFrame() {}, alert: console.log, confirm: () => true,
  WebSocket: class { constructor() { global.lastWS = this; this.readyState = 1; this.sent = []; } send(m) { this.sent.push(m); } close() {} },
});
['maps.js', 'physics.js', 'items.js', 'game.js'].forEach(f => vm.runInThisContext(read(f)));
els.nick.value = 'A'; els.go.onclick(); lastWS.onopen();
assert.deepStrictEqual(JSON.parse(lastWS.sent[0]), { t: 'create', name: 'A' });
const M = o => lastWS.onmessage({ data: JSON.stringify(o) }), run = c => vm.runInThisContext(c);
M({ t: 'hi', id: 1 });
const players = [{ id: 1, name: 'A', skin: 'acorn', vote: 'berry' }, { id: 2, name: 'B', skin: 'lemon', vote: 'moonlake' }];
let base = 0;
for (const id of run('Object.keys(TRACKS)')) {
  M({ t: 'room', code: 'ABCD', host: 1, phase: 'lobby', players });
  M({ t: 'start', in: 4500, slots: { 1: 0, 2: 1 }, map: id, tally: { [id]: 2 } });
  for (let t = 1000; t < 9000; t += 100) frame(base + t);
  M({ t: 's', id: 2, x: 10, y: 0, a: 0, p: 5, d: 2, b: 1, vx: 0, vy: 0, kx: 0, ky: 0 });
  for (let t = 9000; t < 9500; t += 16) frame(base + t);
  // 서버가 확정한 강한 옆 충돌: 내 카트는 구르고(조작 불가), 충격 방향으로 밀려난 뒤, 착지하면 조작이 돌아와야 함
  const x0 = run('me.x');
  M({ t: 'hit', seq: 7, a: 2, b: 1, s: 480, px: 10, py: 5, ev: [{ id: 2, jx: -200, jy: -200, dw: 0, roll: 1, dir: 1 }, { id: 1, jx: 0, jy: 300, dw: 1, roll: 3, dir: 1 }] });
  assert.strictEqual(run('me.roll&&me.roll.type'), 3, '구르기 시작 안 함: ' + id);
  assert.strictEqual(run('me.ack'), 7, 'ack 기록 안 됨');
  for (let t = 9500; t < 9900; t += 16) frame(base + t);
  assert(run('me.roll&&me.roll.type') === 3, '구르는 중이어야 함');
  assert(Math.abs(run('me.y')) > 5 || Math.abs(x0 - run('me.x')) > 5, '충격 방향으로 밀리지 않음');
  for (let t = 9900; t < 11000; t += 16) frame(base + t);
  assert.strictEqual(run('me.roll'), null, '착지 후 구르기 상태가 남음: ' + id);
  M({ t: 'fin', id: 1, time: 50000, place: 1 });
  for (let t = 11000; t < 11500; t += 16) frame(base + t);   // 완주 후에도 계속 달릴 수 있어야 함
  M({ t: 'fin', id: 2, time: 52000, place: 2 }); M({ t: 'results', list: [] });
  for (let t = 11500; t < 12000; t += 16) frame(base + t);
  console.log('  맵 OK:', id); base += 30000;
}
// v6: 아이템/이모지/재접속(resume)/관전 메시지를 받아도 그리기·HUD가 멈추지 않는지
for (const id of run('Object.keys(TRACKS)')) {
  M({ t: 'room', code: 'ABCD', host: 1, phase: 'lobby', players });
  M({ t: 'start', in: 4500, slots: { 1: 0, 2: 1 }, map: id });
  for (let t = 1000; t < 6000; t += 100) frame(base + t);
  M({ t: 'item', it: 'bomb' }); assert.strictEqual(run('held'), 'bomb');
  M({ t: 'box', id: 0, on: 0, by: 1 }); M({ t: 'box', id: 0, on: 1 });
  M({ t: 'obj', id: 5, k: 'bomb', x: 0, y: 0, vx: 300, vy: 0, owner: 2 }); M({ t: 'obj', id: 6, k: 'jam', x: 50, y: 0, vx: 0, vy: 0, owner: 2 });
  M({ t: 'ev', k: 'shield', id: 2, ms: 5000 }); M({ t: 'emo', id: 2, e: 1 });
  for (let t = 6000; t < 6500; t += 16) frame(base + t);
  M({ t: 'ihit', id: 1, k: 'jam', jx: 0, jy: 0, dw: 0, roll: 4, dir: 1, x: 50, y: 0 });
  assert.strictEqual(run('me.roll&&me.roll.type'), 4, '잼에 걸리면 스핀아웃');
  M({ t: 'objx', id: 6, x: 50, y: 0, by: 1 }); M({ t: 'objx', id: 5, gone: 1 });
  for (let t = 6500; t < 7500; t += 16) frame(base + t);
  M({ t: 'resume', map: id, slots: { 1: 0, 2: 1 }, ago: 20000, spec: 0, pos: { 2: { x: 30, y: 5, a: 0, p: 40 } }, fins: [], items: { boxes: run('TRK.boxes.map(()=>1)'), objs: [] }, me: { item: 'shield', last: { x: 20, y: 3, a: 0, p: 30 }, fin: 0 } });
  assert.strictEqual(run('held'), 'shield'); assert(run('racing && !spec && me.p === 30'), '재접속 복귀 상태');
  for (let t = 7500; t < 8000; t += 16) frame(base + t);
  M({ t: 'resume', map: id, slots: { 2: 1 }, ago: 20000, spec: 1, pos: {}, fins: [], items: null, me: null });
  assert(run('spec && !me'), '관전 상태'); for (let t = 8000; t < 8600; t += 16) frame(base + t);
  M({ t: 'results', list: [], titles: [{ id: 1, title: '🚗💥 박치기 대장', n: 4 }] }); assert.strictEqual(run('titles.length'), 1);
  base += 30000;
}
console.log('✅ smoke test passed');
