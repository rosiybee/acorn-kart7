// 실제 서버 + 헤드리스 클라이언트(가짜 DOM 위에서 game.js 실행, 진짜 WebSocket) 통합 하네스
const fs = require('fs'), vm = require('vm'), path = require('path'), { spawn } = require('child_process');
const { performance } = require('perf_hooks');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function startServer(dir, port) {
  const p = spawn('node', ['server.js'], { cwd: dir, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stderr.on('data', d => process.stderr.write('[server] ' + d));
  await new Promise((res, rej) => { p.stdout.on('data', d => /서버/.test(String(d)) && res()); setTimeout(() => rej(new Error('server start timeout')), 5000); });
  return p;
}
function makeClient(dir, port, name, room, WS) {
  const stats = { sent: {}, recv: {}, log: [] }, els = {};
  const c2 = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {}), set: (t, k, v) => (t[k] = v, true) });
  const mkEl = () => ({ classList: { toggle() {}, add() {}, remove() {} }, style: {}, getContext: () => c2, append() {}, remove() {}, select() {}, blur() {}, focus() {}, value: '', textContent: '' });
  class W extends WS { constructor(u) { super(u); stats.ws = this; this.on('message', d => { try { const o = JSON.parse(String(d)); stats.recv[o.t] = (stats.recv[o.t] || 0) + 1; stats.log.push(['<', performance.now(), o]); } catch {} }); }
    send(m) { try { const o = JSON.parse(m); stats.sent[o.t] = (stats.sent[o.t] || 0) + 1; stats.log.push(['>', performance.now(), o]); } catch {} super.send(m); } }
  const g = { console, setTimeout, clearTimeout, URLSearchParams, performance, alert() {}, confirm: () => true, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
    requestAnimationFrame() {}, addEventListener() {}, WebSocket: W,
    document: { getElementById: id => els[id] || (els[id] = mkEl()), createElement: () => mkEl(), activeElement: null, execCommand() {} },
    location: { search: room ? '?room=' + room : '', protocol: 'http:', host: 'localhost:' + port, hostname: 'localhost', origin: 'http://localhost:' + port, pathname: '/' } };
  g.window = g; const ctx = vm.createContext(g);
  const html = fs.readFileSync(path.join(dir, 'public/index.html'), 'utf8');
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) vm.runInContext(fs.readFileSync(path.join(dir, 'public', m[1]), 'utf8'), ctx, { filename: m[1] });
  const run = c => vm.runInContext(c, ctx);
  const cl = { name, run, els, stats, ctx, timer: null };
  const origOnMsg = null;
  cl.join = async () => { els.nick.value = name; els.go.onclick(); await sleep(350); };
  cl.loop = () => { const t0 = performance.now(); cl.timer = setInterval(() => { try { run('frame(performance.now())') } catch (e) { console.log('[' + name + '] frame error', e.message); clearInterval(cl.timer) } }, 16); };
  cl.close = () => { clearInterval(cl.timer); try { stats.ws.close() } catch {} };
  return cl;
}
module.exports = { sleep, startServer, makeClient, performance };
