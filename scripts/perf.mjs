// Wave 6 performance measurement (mock upstream, labelled mock).
// Measures: cold startup time to /healthz, resident memory of the Hub
// process, and a 5,000-request concurrent chat soak through the real
// Hub routing path against a local mock provider.
// Usage: node scripts/perf.mjs [requests] [concurrency]
// Writes docs/perf-evidence.json and prints the numbers.
import http from 'http'; import fs from 'fs'; import { spawn, execSync } from 'child_process';
const N = +(process.argv[2] || 5000), CONC = +(process.argv[3] || 50);
const mock = http.createServer((req, res) => {
  let d = ''; req.on('data', c => d += c); req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'perf-1' }] }));
    res.end(JSON.stringify({ choices: [{ message: { content: 'OK' } }],
      usage: { prompt_tokens: 2, completion_tokens: 2, total_tokens: 4 } }));
  });
});
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mp = mock.address().port;
fs.rmSync('/tmp/nika-perf', { recursive: true, force: true });
const env = { ...process.env, PORT: '18326', NIKA_DATA: '/tmp/nika-perf',
  NIKA_PRESET_BASE_URL_OVERRIDES: JSON.stringify({ groq: `http://127.0.0.1:${mp}/v1` }) };
const t0 = Date.now();
const srv = spawn('node', ['src/server.js'],
  { cwd: new URL('..', import.meta.url).pathname, env, stdio: 'pipe' });
const B = 'http://127.0.0.1:18326';
let startupMs = null;
for (let i = 0; i < 200; i++) {
  try { const r = await fetch(B + '/healthz'); if (r.ok) { startupMs = Date.now() - t0; break; } }
  catch { /* not up yet */ }
  await new Promise(r => setTimeout(r, 25));
}
const token = fs.readFileSync('/tmp/nika-perf/jael-ai-token.txt', 'utf8');
const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
const j = async (p, o = {}) => { const r = await fetch(B + p, o);
  return { r, j: await r.json().catch(() => ({})) }; };
await j('/api/connect/groq', { method: 'POST', headers: H, body: JSON.stringify({ api_key: 'perf-key' }) });
const props = await j('/api/proposals');
await j('/api/proposals/' + props.j.proposals[0].id + '/add', { method: 'POST', headers: H, body: '{}' });
function rssKb(pid) {
  try { return +execSync(`ps -o rss= -p ${pid}`).toString().trim(); }
  catch { return null; }
}
const rssBefore = rssKb(srv.pid);
// soak: unique prompts so the response cache cannot mask routing cost
const lat = []; let errors = 0, done = 0;
const soakStart = Date.now();
async function worker() {
  while (done < N) {
    const i = done++;
    if (i >= N) break;
    const s = Date.now();
    try {
      const r = await fetch(B + '/v1/chat/completions', { method: 'POST', headers: H,
        body: JSON.stringify({ model: 'auto:free-first',
          messages: [{ role: 'user', content: 'perf ' + i }],
          nika: { classification: 'public' } }) });
      await r.json().catch(() => ({}));
      if (r.status !== 200) errors++;
    } catch { errors++; }
    lat.push(Date.now() - s);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
const soakMs = Date.now() - soakStart;
lat.sort((a, b) => a - b);
const pct = p => lat[Math.min(lat.length - 1, Math.floor(lat.length * p))];
const rssAfter = rssKb(srv.pid);
const out = {
  measured_at: new Date().toISOString(), upstream: 'mock (local, labelled)',
  node: process.version, platform: process.platform + ' ' + process.arch,
  startup_ms_to_healthz: startupMs,
  rss_mb_before_soak: rssBefore ? +(rssBefore / 1024).toFixed(1) : null,
  rss_mb_after_soak: rssAfter ? +(rssAfter / 1024).toFixed(1) : null,
  soak: { requests: N, concurrency: CONC, errors,
    wall_ms: soakMs, req_per_s: +(N / (soakMs / 1000)).toFixed(1),
    p50_ms: pct(0.5), p95_ms: pct(0.95), p99_ms: pct(0.99),
    max_ms: lat[lat.length - 1] },
};
fs.writeFileSync(new URL('../docs/perf-evidence.json', import.meta.url),
  JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
srv.kill(); mock.close();
process.exit(errors ? 1 : 0);
