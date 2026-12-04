// 도토리 숲 카트 - 방/카운트다운/순위/충돌/아이템을 관리하는 WebSocket 서버
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Collider } = require('./public/collide.js');
const { PHYS, COLP, makeTrack } = require('./public/physics.js');
const { ItemWorld } = require('./public/items.js');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const SKINS = ['acorn', 'strawberry', 'teacup', 'mushroom', 'lemon', 'blueberry'], MAXP = 6, GRACE = 45000, EMOJIS = 6;   // GRACE: 연결이 끊긴 사람을 이만큼(ms) 기다려 줌(새로고침/잠깐 끊김)
// 맵 목록은 public/maps.js 와 항상 같게 유지 (파일에서 직접 읽음)
const TRACKS = require('vm').runInNewContext(fs.readFileSync(path.join(PUB, 'maps.js'), 'utf8') + ';TRACKS'), MAPS = Object.keys(TRACKS);
const num = (v, m) => { v = +v; return Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0; };

const server = http.createServer((q, r) => {
  let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400); return r.end(); }
  if (u === '/healthz') return r.end('ok');
  if (u === '/') u = '/index.html';
  const f = path.join(PUB, path.normalize(u));
  if (!f.startsWith(PUB)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  });
});

const rooms = new Map();
let nid = 1;
const send = (ws, m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));
const bcast = (r, m, except) => r.players.forEach(p => p.ws !== except && send(p.ws, m));
const racers = r => r.players.filter(p => !p.spec);                       // 관전자(경주 중간에 들어온 사람)는 순위/완주 판정에서 제외
const info = r => ({ t: 'room', code: r.code, host: r.host, phase: r.phase,
  players: r.players.map(p => ({ id: p.id, name: p.name, skin: p.skin, vote: p.vote || null, spec: p.spec ? 1 : 0, off: p.dc ? 1 : 0, bd: p.badge || '' })) });
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''); } while (rooms.has(c)); return c; };
// 아이템 확률용 순위(0=1등 ~ 1=꼴등)
function rankFrac(r, me) {
  const L = racers(r).sort((a, b) => (b.fin ? 1e9 - b.fin : b.p) - (a.fin ? 1e9 - a.fin : a.p)), i = L.indexOf(me);
  return L.length > 1 && i >= 0 ? i / (L.length - 1) : .5;
}

function end(r) {
  if (r.phase !== 'race') return;
  r.phase = 'results'; clearTimeout(r.timer);
  const list = racers(r)
    .sort((a, b) => a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.p - a.p)
    .map(p => ({ id: p.id, name: p.name, time: p.fin || null }));
  // 타이틀: 우선순위 순서대로, 한 사람에게는 하나만. 이미 받은 사람은 건너뛰고 다음 사람에게 넘김. 동점이면 주지 않음.
  const titles = [], got = new Set(), rc = racers(r);
  const give = (key, min, title) => { const c = rc.filter(p => !got.has(p.id) && (p[key] || 0) >= min).sort((a, b) => b[key] - a[key]); if (c.length && !(c[1] && c[1][key] === c[0][key])) { got.add(c[0].id); titles.push({ id: c[0].id, title, n: Math.round(c[0][key]) }); } };
  if (rc.length >= 2) {
    give('rams', 3, '🚗💥 박치기 대장'); give('hurt', 3, '🎯 인기과녁'); give('driftS', 6, '🌀 도파민중독자'); give('bombs', 2, '💣 테러리스트'); give('emoN', 3, '🤖 리액션봇');
    const lastId = rc.length >= 3 && list[list.length - 1].time ? list[list.length - 1].id : 0;   // 완주한 꼴등(3명 이상일 때)
    if (lastId && !got.has(lastId)) titles.push({ id: lastId, title: '🐌 산책러', n: 0 });
  }
  r.players.forEach(p => { const t = titles.find(x => x.id === p.id); p.badge = t ? t.title.split(' ')[0] : ''; });   // 다음 판 이름표
  bcast(r, info(r));
  r.lastResults = { t: 'results', list, titles };
  bcast(r, r.lastResults);
}

// 사람이 방에서 완전히 빠짐 (연결이 끊긴 채 GRACE 가 지났거나, 관전자가 나감)
function drop(room, me) {
  clearTimeout(me.dcTimer);
  if (!room.players.includes(me)) return;
  room.players = room.players.filter(p => p !== me); room.col.remove(me.id);
  if (!room.players.length) { clearTimeout(room.timer); rooms.delete(room.code); return; }
  if (room.host === me.id) room.host = (room.players.find(p => !p.dc) || room.players[0]).id;
  bcast(room, { t: 'left', id: me.id }); bcast(room, info(room));
  if (room.phase === 'race' && racers(room).every(p => p.fin)) end(room);
}

// 경주 중에 들어오거나 다시 들어온 사람에게 지금 상황을 통째로 알려 줌
function resumeMsg(room, me, now) {
  const pos = {}, fins = [];
  racers(room).forEach(p => { if (p.last) pos[p.id] = p.last; if (p.fin) fins.push({ id: p.id, time: p.fin }); });
  fins.sort((a, b) => a.time - b.time); fins.forEach((f, i) => f.place = i + 1);
  return { t: 'resume', map: room.map, slots: room.slots, ago: now - room.startAt, spec: me.spec ? 1 : 0, pos, fins, items: room.items ? room.items.snapshot() : null,
    me: me.spec ? null : { item: me.item || null, last: me.last || null, fin: me.fin || 0 } };
}

const wss = new WebSocketServer({ server, maxPayload: 2048 });
wss.on('connection', ws => {
  ws.alive = true; ws.on('pong', () => ws.alive = true);
  let room = null, me = null, tokens = 120, tokT = Date.now(), dropped = 0;
  const join = (r, name, asSpec) => {
    room = r; me = { id: nid++, ws, name, tok: crypto.randomBytes(8).toString('hex'), skin: SKINS.find(k => !room.players.some(p => p.skin === k)) || SKINS[0], p: 0, fin: 0, item: null, shieldUntil: 0, emoT: 0, spec: !!asSpec, dc: 0, last: null };
    room.players.push(me);
    send(ws, { t: 'hi', id: me.id, tok: me.tok, room: room.code }); bcast(room, info(room));
    if (asSpec) send(ws, resumeMsg(room, me, Date.now()));
  };
  ws.on('message', raw => {
    // 메시지 폭주 방지: 초당 60개(순간 120개)까지만 처리
    const now0 = Date.now(); tokens = Math.min(120, tokens + (now0 - tokT) * .06); tokT = now0;
    if (tokens < 1) { if (++dropped > 400) ws.terminate(); return; } tokens--;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'rejoin') {   // 새로고침/끊김 뒤 같은 사람으로 복귀 (방 코드 + 비밀 토큰이 맞아야 함)
      if (room) return;
      const r = rooms.get(String(m.room || '').toUpperCase()), p = r && r.players.find(q => q.tok && q.tok === String(m.tok || ''));
      if (!p) return send(ws, { t: 'norejoin' });
      if (p.ws && p.ws !== ws) { p.ws.dead = true; try { p.ws.close(4000); } catch { } }   // 다른 탭에서 이미 접속 중이면 그쪽을 내보냄
      clearTimeout(p.dcTimer); p.dc = 0; p.ws = ws; room = r; me = p;
      send(ws, { t: 'hi', id: me.id, tok: me.tok, room: room.code }); bcast(room, info(room));
      if (room.phase === 'race' || room.phase === 'results') { send(ws, resumeMsg(room, me, Date.now())); if (room.phase === 'results' && room.lastResults) send(ws, room.lastResults); }
      return;
    }
    if (m.t === 'create' || m.t === 'join') {
      if (room) return;
      const name = String(m.name || '').trim().slice(0, 10) || '이름없음';
      if (m.t === 'create') {
        const r = { code: newCode(), players: [], host: 0, phase: 'lobby', startAt: 0, timer: null, col: new Collider(), N: 0, items: null, map: null, slots: {}, lastResults: null };
        rooms.set(r.code, r); join(r, name); room.host = me.id; bcast(room, info(room));
      } else {
        const r = rooms.get(String(m.room || '').toUpperCase());
        if (!r) return send(ws, { t: 'err', msg: '방을 찾을 수 없어요. 링크를 다시 확인해 주세요.' });
        if (r.players.length >= MAXP) return send(ws, { t: 'err', msg: '방이 가득 찼어요 (최대 6명).' });
        join(r, name, r.phase !== 'lobby');   // 경주가 이미 시작됐으면 관전자로 입장 (다음 판부터 참가)
      }
      return;
    }
    if (!room || !me) return;
    const now = Date.now();
    switch (m.t) {
      case 's': {
        if (me.spec || (room.phase !== 'race' && room.phase !== 'results')) return;
        me.p = num(m.p, 1e6);
        if (room.phase === 'race' && (m.d | 0) >= 1 && me.sT) me.driftS = (me.driftS || 0) + Math.min(.15, (now - me.sT) / 1000);   // 드리프트 누적 시간(초)
        me.sT = now;
        const x = num(m.x, 3000), y = num(m.y, 3000), vx = num(m.vx, 900), vy = num(m.vy, 900), kx = num(m.kx, 900), ky = num(m.ky, 900), a = num(m.a, 100);
        me.last = { x, y, a, p: me.p };
        bcast(room, { t: 's', id: me.id, x, y, a, p: me.p, d: m.d | 0, b: m.b | 0, vx, vy, kx, ky, av: num(m.av, 6), og: m.og | 0 }, ws);
        room.col.report(me.id, { x, y, a, vx, vy, kx, ky, bo: m.b, skin: me.skin, ack: m.ak }, now);   // 충돌 판정용 (서버가 충돌을 한 번만 확정)
        break;
      }
      case 'pk': {   // 아이템 상자 줍기
        if (me.spec || room.phase !== 'race' || !room.items || !me.last || now < room.startAt) return;
        const it = room.items.pickup(me, m.b, me.last, now, rankFrac(room, me));
        if (it) { send(ws, { t: 'item', it }); bcast(room, { t: 'box', id: m.b | 0, on: 0, by: me.id }); }
        break;
      }
      case 'use': {  // 아이템 쓰기
        if (me.spec || room.phase !== 'race' || !room.items || !me.item) return;
        const st = room.col.snap(now).find(b => b.id === me.id) || (me.last && { x: me.last.x, y: me.last.y, a: me.last.a, vx: 0, vy: 0 });
        room.items.use(me, st, now, { bodies: room.col.snap(now), players: racers(room) }).forEach(e => bcast(room, e));
        break;
      }
      case 'emo': {  // 이모지 반응 (1초에 한 번)
        const e = m.e | 0; if (e < 0 || e >= EMOJIS || now - me.emoT < 900) return;
        me.emoT = now; me.emoN = (me.emoN || 0) + 1; bcast(room, { t: 'emo', id: me.id, e });
        break;
      }
      case 'vote':
        if (room.phase !== 'lobby' || !MAPS.includes(m.map)) return;
        me.vote = m.map; room.warned = false; bcast(room, info(room));
        break;
      case 'start': {
        if (room.host !== me.id || room.phase !== 'lobby') return;
        const away = room.players.filter(p => p.dc); away.forEach(p => drop(room, p));   // 연결이 끊긴 채인 사람은 이번 판에서 제외
        const nov = room.players.filter(p => !p.vote);
        if (nov.length && !room.warned) {   // 투표 안 한 사람이 있으면 먼저 알려 주고, 방장이 한 번 더 누르면 그대로 시작
          room.warned = true;
          nov.forEach(p => send(p.ws, { t: 'needvote', host: p.id === room.host ? 1 : 0, names: nov.map(q => q.name) }));
          if (!nov.some(p => p.id === room.host)) send(ws, { t: 'needvote', host: 1, names: nov.map(q => q.name) });
          return;
        }
        room.warned = false;
        room.phase = 'race'; room.startAt = now + 4500; room.col = new Collider(); room.lastResults = null; room.players.forEach(p => { p.rams = 0; p.hurt = 0; p.driftS = 0; p.bombs = 0; p.emoN = 0; p.sT = 0; });
        const slots = {};
        room.players.forEach((p, i) => { slots[p.id] = i; p.fin = 0; p.p = 0; p.item = null; p.shieldUntil = 0; p.last = null; });
        const tally = {}; MAPS.forEach(k => tally[k] = 0);
        room.players.forEach(p => { if (p.vote) tally[p.vote]++; });
        const top = Math.max(...Object.values(tally)), cand = MAPS.filter(k => tally[k] === top);
        const map = cand[Math.random() * cand.length | 0]; // 최다 득표 맵 (동률/무투표면 그 중 무작위)
        const trk = makeTrack(TRACKS[map]); room.N = trk.N; room.map = map; room.slots = slots; room.items = ItemWorld(trk);
        bcast(room, { t: 'start', in: 4500, slots, map, tally });
        break;
      }
      case 'fin': {
        if (me.spec || (room.phase !== 'race' && room.phase !== 'results') || me.fin) return;
        const time = now - room.startAt;
        if (time < 8000) return; // 말이 안 되는 기록 무시
        if (room.N && me.p < PHYS.LAPS * room.N - 12) return; // 3바퀴를 달린 것으로 보고되지 않았으면 무시
        me.fin = time;
        const place = racers(room).filter(p => p.fin).length;
        bcast(room, { t: 'fin', id: me.id, time, place });
        if (racers(room).every(p => p.fin)) end(room);
        else if (place === 1) room.timer = setTimeout(() => end(room), 60000); // 1등 후 60초 뒤 마감
        break;
      }
      case 'reset':
        if (room.host !== me.id || room.phase === 'lobby') return;
        clearTimeout(room.timer); room.phase = 'lobby'; room.items = null;
        room.players.forEach(p => { p.vote = null; p.spec = false; p.item = null; });   // 관전하던 사람도 다음 판부터 참가
        bcast(room, info(room));
        break;
    }
  });
  ws.on('close', () => {
    if (!room || !me || ws.dead || me.ws !== ws) return;
    if (me.spec) return drop(room, me);
    me.ws = null; me.dc = Date.now(); bcast(room, info(room));   // 잠깐 기다려 줌: 새로고침해서 돌아오면 같은 자리로 복귀
    me.dcTimer = setTimeout(() => drop(room, me), GRACE);
  });
});
setInterval(() => wss.clients.forEach(w => { if (!w.alive) return w.terminate(); w.alive = false; w.ping(); }), 25000);
// 충돌/아이템 판정: 초당 30번. 서버가 각 충돌을 한 번만 확정하고, 관련된 모든 카트에게 같은 결과를 보냄
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    if ((r.phase !== 'race' && r.phase !== 'results') || now < r.startAt) continue;
    if (r.items) { const byId = new Map(r.players.map(p => [p.id, p])); for (const e of r.items.tick(now, r.col.snap(now), byId)) { bcast(r, e); if (e.t === 'ihit' && e.k === 'bomb') { const ow = byId.get(e.by); if (ow && ow.id !== e.id) ow.bombs = (ow.bombs || 0) + 1; } } }
    if (r.players.length < 2) continue;
    for (const h of r.col.tick(now)) {
      bcast(r, { t: 'hit', ...h });
      if (h.s >= COLP.ramFrom) { const at = r.players.find(p => p.id === h.att), vi = r.players.find(p => p.id === (h.a === h.att ? h.b : h.a)); if (at) at.rams = (at.rams || 0) + 1; if (vi) vi.hurt = (vi.hurt || 0) + 1; }   // 박치기 통계(결과 타이틀용)
    }
  }
}, 33);
server.listen(PORT, () => console.log('🍄 도토리 숲 카트 서버: http://localhost:' + PORT));
