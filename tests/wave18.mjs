import './console-auth.mjs';
import http from 'node:http'; import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };
const H = require('../src/hero.js'); const { openDb } = require('../src/db.js');

// ---- Unit: empty hero, modality derivation, switch cap ----
fs.rmSync('/tmp/nika-test18-unit', { recursive: true, force: true });
const udb = openDb('/tmp/nika-test18-unit/nika.db');
let uh = H.hero(udb);
ok('empty hero shape', uh.modalities.length === 8 && uh.budget.models.length === 0
  && uh.chains.length === 0 && uh.pressure.active === 0 && uh.queue.active === null
  && uh.queue.entries.length === 0);
ok('empty budget pct null + unknown 0', uh.budget.pct_remaining === null
  && uh.budget.total_known === 0 && uh.budget.unknown_quota_count === 0);
ok('empty fusion unavailable honest', (() => { const f = uh.modalities.find(m => m.id === 'fusion');
  return f.count === 0 && f.approved === 0 && f.status === 'unavailable'; })());
ok('empty modalities empty status', uh.modalities.filter(m => m.id !== 'fusion')
  .every(m => m.count === 0 && m.status === 'empty'));
ok('default strategy balanced 40/20/40', uh.strategy.name === 'balanced'
  && uh.strategy.weights.reliability === 40 && uh.strategy.weights.speed === 20
  && uh.strategy.weights.intelligence === 40 && uh.strategy.manual_order.length === 0);
ok('modalityOf derivation', H.modalityOf({ capabilities: '{"modality":"image"}' }) === 'image'
  && H.modalityOf({ capabilities: '{"embedding":true}' }) === 'embeddings'
  && H.modalityOf({ capabilities: '{"video":true}' }) === 'video'
  && H.modalityOf({ capabilities: '{"search":true}' }) === 'search'
  && H.modalityOf({ capabilities: '{"decision":true}' }) === 'decision'
  && H.modalityOf({ capabilities: '{"audio":true}' }) === 'audio'
  && H.modalityOf({ capabilities: '{"tools":true,"vision":true}' }) === 'chat'
  && H.modalityOf({ capabilities: 'not json' }) === 'chat'
  && H.modalityOf({ capabilities: '{"modality":"embedding"}' }) === 'embeddings');
for (let i = 0; i < 105; i++)
  H.recordSwitch(udb, { from_model: 'm' + i, to_model: 'm' + (i + 1), reason: 'failure', request_id: 'r' + i });
ok('switches capped at 100, latest first', H.getSwitches(udb).length === 100
  && H.getSwitches(udb)[0].from_model === 'm104');
ok('switch dedupe same request', H.recordSwitch(udb,
  { from_model: 'm104', to_model: 'm105', reason: 'failure', request_id: 'r104' }) === null
  && H.getSwitches(udb).length === 100);
udb.close();

// ---- Server + mock upstream ----
const mock = http.createServer((req, res) => { let d = ''; req.on('data', c => d += c); req.on('end', () => {
  let b = {}; try { b = JSON.parse(d || '{}') } catch {}
  res.setHeader('Content-Type', 'application/json');
  if (req.url.endsWith('/models')) { res.end(JSON.stringify({ data: [{ id: 'good-1' }] })); return; }
  if (b.model === 'bad-1') { res.statusCode = 429;
    res.end(JSON.stringify({ error: { message: 'rate limited, slow down' } })); return; }
  if (b.model === 'quota-1') { res.statusCode = 402;
    res.end(JSON.stringify({ error: { message: 'insufficient quota balance' } })); return; }
  res.end(JSON.stringify({ choices: [{ message: { content: 'OK from ' + b.model } }],
    usage: { prompt_tokens: 3, completion_tokens: 3, total_tokens: 6 } })); }); });
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mp = mock.address().port;
fs.rmSync('/tmp/nika-test18', { recursive: true, force: true });
fs.rmSync('/tmp/nika-test18-home', { recursive: true, force: true });
const cwd = new URL('..', import.meta.url).pathname;
const srv = spawn('node', ['src/server.js'], { cwd,
  env: { ...process.env, PORT: '18348', NIKA_DATA: '/tmp/nika-test18', HOME: '/tmp/nika-test18-home' },
  stdio: 'pipe' });
await new Promise(r => setTimeout(r, 900));
const B = 'http://127.0.0.1:18348';
const token = fs.readFileSync('/tmp/nika-test18/jael-ai-token.txt', 'utf8').trim();
const j = async (p, o = {}) => { const r = await fetch(B + p, o);
  return { r, j: await r.json().catch(() => ({})) }; };
const post = (p, b, h = {}) => j(p, { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b || {}) });
const chat = (model, text) => post('/v1/chat/completions',
  { model, messages: [{ role: 'user', content: text }], nika: { classification: 'public' } },
  { Authorization: 'Bearer ' + token });

// Providers + models (one provider each: circuit isolation)
const defs = [
  ['smart', 'good-1', 'free', { tools: true }, 900],
  ['fast', 'good-1', 'free', { tools: true }, 500],
  ['unknown', 'good-1', 'free', { tools: true }, null],
  ['paidm', 'good-1', 'paid', { tools: true }, null],
  ['img', 'good-1', 'free', { modality: 'image' }, null],
  ['emb', 'good-1', 'free', { embedding: true }, null],
  ['exhausted', 'good-1', 'free', { tools: true }, 0],
  ['bad', 'bad-1', 'free', { tools: true }, null],
  ['localm', 'good-1', 'local', { tools: true }, null],
  ['cool', 'good-1', 'free', { tools: true }, null]];
for (const [name, upstream, cls, caps, quota] of defs) {
  await post('/api/providers', { id: 'prov-' + name, name, base_url: `http://127.0.0.1:${mp}/v1` });
  await post('/api/models', { id: name + '/m', provider_id: 'prov-' + name, upstream_id: upstream,
    display_name: name, capacity_class: cls, capabilities: caps,
    ...(quota !== null ? { quota_tokens: quota } : {}) });
}
// Measured stats + usage + pressure fixtures straight in the DB (WAL-shared)
const db = openDb('/tmp/nika-test18/nika.db');
const stats = { 'smart/m': [95, 20, 80], 'fast/m': [40, 99, 80], 'unknown/m': [60, 60, 60],
  'paidm/m': [99, 99, 99], 'exhausted/m': [90, 90, 90], 'bad/m': [10, 10, 10],
  'localm/m': [50, 50, 50], 'cool/m': [70, 70, 70] };
for (const [id, [q, s, r]] of Object.entries(stats))
  db.prepare('UPDATE models SET quality=?,speed=?,reliability=? WHERE id=?').run(q, s, r, id);
db.prepare(`INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,created_at)
  VALUES('vid/m','prov-img','v1','vid','free','{"video":true}',0,1,?)`).run(new Date().toISOString());
const used = (model, tokens) => db.prepare('INSERT INTO usage_ledger VALUES(?,?,?,?,?,?,?,?,?)')
  .run('u-' + model, 'seed', 'jael-ai', 'prov-x', model, tokens, 0, 'free', new Date().toISOString());
used('smart/m', 100); used('fast/m', 500); used('unknown/m', 42);
const attempt = (id, model, status, at, detail = 'boom') =>
  db.prepare('INSERT INTO request_attempts VALUES(?,?,?,?,?,?,?,?)')
    .run(id, 'seed-req', 'prov-x', model, status, detail, 5, at);
const nowIso = new Date().toISOString();
attempt('a1', 'fast/m', 'error', nowIso); attempt('a2', 'bad/m', 'error', nowIso);
attempt('a3', 'fast/m', 'error', new Date(Date.now() - 2 * 3600e3).toISOString());
attempt('a4', 'smart/m', 'ok', nowIso, '');
db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('circuit_state', JSON.stringify({
  'prov-cool': { failures: 3, state: 'open', opened_until: Date.now() + 60000, last: nowIso },
  ghost: { failures: 3, state: 'open', opened_until: Date.now() + 60000, last: nowIso } }));

// ---- Hero: shape, modalities, budget math, pressure, queue ----
let hero = (await j('/api/models/hero')).j;
const mod = id => hero.modalities.find(m => m.id === id);
ok('hero keys', ['modalities', 'budget', 'strategy', 'chains', 'pressure', 'queue']
  .every(k => k in hero));
ok('modality ids order', hero.modalities.map(m => m.id).join(',')
  === 'chat,image,video,audio,embeddings,decision,search,fusion');
ok('chat count/approved ready', mod('chat').count === 8 && mod('chat').approved === 8
  && mod('chat').status === 'ready');
ok('image+embeddings ready', mod('image').approved === 1 && mod('image').status === 'ready'
  && mod('embeddings').approved === 1 && mod('embeddings').status === 'ready');
ok('video count includes unapproved, status empty', mod('video').count === 1
  && mod('video').approved === 0 && mod('video').status === 'empty');
ok('audio/decision/search empty', ['audio', 'decision', 'search']
  .every(id => mod(id).count === 0 && mod(id).status === 'empty'));
ok('fusion = eligible chat (5) ready', mod('fusion').count === 5
  && mod('fusion').approved === 5 && mod('fusion').status === 'ready');
const bud = Object.fromEntries(hero.budget.models.map(m => [m.id, m]));
ok('budget totals known-only', hero.budget.total_known === 2000 && hero.budget.used === 600
  && hero.budget.remaining === 1400 && hero.budget.pct_remaining === 70);
ok('budget unknown count', hero.budget.unknown_quota_count === 7);
ok('budget basis explains remaining+used', /remaining/.test(hero.budget.basis)
  && /usage_ledger/.test(hero.budget.basis) && /unknown/.test(hero.budget.basis));
ok('smart quota math total=remaining+used', bud['smart/m'].quota_remaining === 900
  && bud['smart/m'].quota_used === 100 && bud['smart/m'].quota_total === 1000
  && bud['smart/m'].quota_known === true);
ok('unknown quota nulls, used still measured', bud['unknown/m'].quota_known === false
  && bud['unknown/m'].quota_remaining === null && bud['unknown/m'].quota_total === null
  && bud['unknown/m'].quota_used === 42);
ok('budget model fields', ['id', 'display_name', 'provider', 'capacity_class', 'modality',
  'quota_total', 'quota_used', 'quota_remaining', 'quota_known', 'reset_at', 'expires_at',
  'reliability', 'speed', 'quality', 'score', 'rank', 'enabled']
  .every(k => k in bud['smart/m']) && bud['img/m'].modality === 'image'
  && bud['emb/m'].modality === 'embeddings');
ok('budget rank eligible first, smart #1', bud['smart/m'].rank === 1
  && bud['exhausted/m'].rank > bud['fast/m'].rank && bud['paidm/m'].rank > bud['fast/m'].rank);
ok('pressure failures/cooldowns/active', hero.pressure.failures_30m === 2
  && hero.pressure.cooldowns === 3 && hero.pressure.active === 4);
ok('pressure penalties failures+circuits capped', hero.pressure.penalties.length === 4
  && hero.pressure.penalties.some(p => p.kind === 'failure')
  && hero.pressure.penalties.some(p => p.kind === 'circuit_open' && p.provider === 'prov-cool'));
ok('pressure circuits open list', Array.isArray(hero.pressure.circuits)
  && hero.pressure.circuits.length === 2);
let q = hero.queue;
ok('queue active = first eligible smart', q.active.model_id === 'smart/m'
  && q.entries[0].model_id === 'smart/m' && q.entries[0].status === 'active'
  && q.entries[0].position === 1);
ok('queue basis truthful', /next to serve/.test(q.basis) && /auto:free-first/.test(q.basis));
ok('queue active fields', ['model_id', 'provider', 'display_name', 'status',
  'quota_remaining', 'quota_total', 'reset_at', 'health', 'cooldown_until',
  'last_success_at', 'last_failure_at'].every(k => k in q.active)
  && q.active.last_success_at === nowIso);
ok('queue next queued', q.entries[1].status === 'queued' && q.entries[1].position === 2
  && q.entries.every((e, i) => e.position === i + 1));
const qe = Object.fromEntries(q.entries.map(e => [e.model_id, e]));
ok('queue exhausted entry after eligible', qe['exhausted/m'].status === 'exhausted'
  && qe['exhausted/m'].position > qe['fast/m'].position
  && /exhausted/i.test(qe['exhausted/m'].reason));
ok('queue cooldown entry + until', qe['cool/m'].status === 'cooldown'
  && !!qe['cool/m'].cooldown_until && /circuit/i.test(qe['cool/m'].reason));
ok('queue paid blocked $0 reason', qe['paidm/m'].status === 'blocked'
  && /\$0/.test(qe['paidm/m'].reason));
ok('queue entry fields', ['position', 'model_id', 'provider', 'display_name',
  'capacity_class', 'modality', 'status', 'quota_remaining', 'quota_total',
  'reset_at', 'health', 'cooldown_until', 'score', 'reason']
  .every(k => k in q.entries[0]));
let q2 = (await j('/api/routing/queue')).j;
ok('GET /api/routing/queue same object', q2.active.model_id === q.active.model_id
  && q2.entries.length === q.entries.length && Array.isArray(q2.switches));

// ---- Strategy: persist + ranking effect + validation + switch ----
let st = await post('/api/routing/strategy', { name: 'fastest' });
ok('strategy fastest persists preset weights', st.r.status === 200
  && st.j.strategy.name === 'fastest' && st.j.strategy.weights.speed === 70);
hero = (await j('/api/models/hero')).j;
ok('fastest queue active = fast', hero.queue.active.model_id === 'fast/m'
  && hero.strategy.name === 'fastest');
ok('manual_strategy switch recorded', hero.queue.switches.some(s =>
  s.reason === 'manual_strategy' && s.from_model === 'smart/m' && s.to_model === 'fast/m'));
let rx = (await j('/api/route-explain?model=auto:free-first&classification=public')).j;
ok('fastest route-explain ranks fast first', rx.ranked[0].id === 'fast/m');
st = await post('/api/routing/strategy', { name: 'smartest' });
hero = (await j('/api/models/hero')).j;
ok('smartest queue active = smart', hero.queue.active.model_id === 'smart/m');
st = await post('/api/routing/strategy',
  { name: 'manual', manual_order: ['unknown/m', 'smart/m'] });
hero = (await j('/api/models/hero')).j;
ok('manual order first then score', hero.queue.entries[0].model_id === 'unknown/m'
  && hero.queue.entries[1].model_id === 'smart/m'
  && hero.strategy.manual_order.join(',') === 'unknown/m,smart/m');
st = await post('/api/routing/strategy',
  { name: 'custom', weights: { reliability: 0, speed: 0, intelligence: 100 } });
hero = (await j('/api/models/hero')).j;
ok('custom intelligence-only active smart', st.r.status === 200
  && hero.queue.active.model_id === 'smart/m' && hero.strategy.weights.intelligence === 100);
ok('invalid strategy 400', (await post('/api/routing/strategy', { name: 'turbo' })).r.status === 400);
ok('invalid custom weights 400', (await post('/api/routing/strategy',
  { name: 'custom', weights: { reliability: 0, speed: 0, intelligence: 0 } })).r.status === 400);
ok('manual unknown model 400', (await post('/api/routing/strategy',
  { name: 'manual', manual_order: ['nope/m'] })).r.status === 400);
await post('/api/routing/strategy', { name: 'balanced' });

// ---- Chains: CRUD + validation + routing restriction + $0 guardrail ----
let ch = await post('/api/chains', { name: 'my-chain', model_ids: ['bad/m', 'smart/m', 'paidm/m'] });
ok('chain created callable auto:my-chain', ch.r.status === 201
  && ch.j.callable === 'auto:my-chain' && ch.j.model_ids.length === 3 && !!ch.j.created_at);
ok('chain duplicate 409', (await post('/api/chains',
  { name: 'my-chain', model_ids: ['smart/m'] })).r.status === 409);
ok('chain reserved name 400', (await post('/api/chains',
  { name: 'best', model_ids: ['smart/m'] })).r.status === 400);
ok('chain bad slug 400', (await post('/api/chains',
  { name: 'My Chain!', model_ids: ['smart/m'] })).r.status === 400);
ok('chain unapproved model 400', (await post('/api/chains',
  { name: 'c2', model_ids: ['vid/m'] })).r.status === 400);
ok('chain unknown model 400', (await post('/api/chains',
  { name: 'c3', model_ids: ['ghost/m'] })).r.status === 400);
ok('chain empty models 400', (await post('/api/chains',
  { name: 'c4', model_ids: [] })).r.status === 400);
hero = (await j('/api/models/hero')).j;
ok('hero chains listed', hero.chains.length === 1 && hero.chains[0].callable === 'auto:my-chain');
rx = (await j('/api/route-explain?model=auto:my-chain&classification=public')).j;
ok('chain restricts + chain order wins over score',
  rx.ranked.map(x => x.id).join(',') === 'bad/m,smart/m');
ok('chain $0 guardrail excludes paid', rx.excluded.some(x => x.id === 'paidm/m' && /\$0/.test(x.reason)));
ok('chain excludes non-members with reason', rx.excluded.some(x => x.id === 'fast/m'
  && /Not in chain/.test(x.reason)));
rx = (await j('/api/route-explain?model=auto:private&classification=public')).j;
ok('auto:private local only', rx.ranked.every(x => x.capacity_class === 'local')
  && rx.ranked.some(x => x.id === 'localm/m'));
let models = (await j('/v1/models', { headers: { Authorization: 'Bearer ' + token } })).j;
ok('chain in /v1/models virtual group', models.groups.virtual.some(m => m.id === 'auto:my-chain'));
ok('unknown auto still 400', (await chat('auto:nope', 'hello unknown ' + Date.now())).r.status === 400);

// ---- Failover: 429 -> next queued succeeds, switch recorded ----
let res = await chat('auto:my-chain', 'failover please ' + Date.now());
ok('429 failover seamless success', res.r.status === 200
  && res.j.nika.hub_model === 'smart/m' && res.j.nika.fallback === true);
hero = (await j('/api/models/hero')).j;
ok('switch recorded rate_limited_429', hero.queue.switches[0].reason === 'rate_limited_429'
  && hero.queue.switches[0].from_model === 'bad/m'
  && hero.queue.switches[0].to_model === 'smart/m'
  && hero.queue.switches[0].request_id === res.j.nika.request_id);

// ---- Quota hits zero on consume: exhausted + switch ----
await post('/api/providers', { id: 'prov-tiny', name: 'tiny', base_url: `http://127.0.0.1:${mp}/v1` });
await post('/api/models', { id: 'tiny/m', provider_id: 'prov-tiny', upstream_id: 'good-1',
  display_name: 'tiny', capacity_class: 'free', capabilities: { tools: true }, quota_tokens: 5 });
res = await chat('tiny/m', 'drain me ' + Date.now());
ok('tiny chat ok (6 tokens > 5 remaining)', res.r.status === 200);
hero = (await j('/api/models/hero')).j;
const tinyQ = hero.queue.entries.find(e => e.model_id === 'tiny/m');
ok('quota zero -> queue exhausted', tinyQ.status === 'exhausted' && tinyQ.quota_remaining === 0);
ok('quota_exhausted switch recorded', hero.queue.switches.some(s =>
  s.reason === 'quota_exhausted' && s.from_model === 'tiny/m' && s.to_model));

// ---- Chain update / rename / delete ----
ch = await post('/api/chains/my-chain', { name: 'renamed', model_ids: ['smart/m', 'fast/m'] });
ok('chain update+rename', ch.r.status === 200 && ch.j.callable === 'auto:renamed'
  && ch.j.model_ids.join(',') === 'smart/m,fast/m');
ok('old chain name unknown after rename', (await chat('auto:my-chain', 'gone ' + Date.now())).r.status === 400);
let del = await j('/api/chains/renamed', { method: 'DELETE' });
ok('chain delete', del.r.status === 200 && del.j.deleted === 'renamed');
ok('chain delete again 404', (await j('/api/chains/renamed', { method: 'DELETE' })).r.status === 404);
hero = (await j('/api/models/hero')).j;
ok('hero chains empty after delete', hero.chains.length === 0);

// ---- Version (superseded by rc.14, wave19) ----
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const srvSrc = fs.readFileSync('src/server.js', 'utf8');
ok('version pkg+server agree', srvSrc.includes(pkg.version) && !srvSrc.includes('1.0.0-rc.12'));
ok('wave18 in test script', pkg.scripts.test.includes('tests/wave18.mjs'));

console.log(`wave18: ${pass} pass, ${fail} fail`);
db.close(); srv.kill(); mock.close();
process.exit(fail ? 1 : 0);
