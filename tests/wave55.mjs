// Wave 55 — fail-closed hardening: scoped resets, unknown-price paid,
// metrics admin gate, embedding fail-closed, real-id Base44 seed,
// settings allowlist, dismiss 404.
import './console-auth.mjs';
import http from 'node:http'; import fs from 'node:fs'; import { spawn } from 'node:child_process';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };

const hits = {};
const mock = http.createServer((req, res) => { let d = ''; req.on('data', c => d += c); req.on('end', () => {
  let b = {}; try { b = JSON.parse(d || '{}'); } catch {}
  res.setHeader('Content-Type', 'application/json');
  if (req.url.endsWith('/models')) { res.end(JSON.stringify({ data: [{ id: 'free-1' }, { id: 'emb-1' }] })); return; }
  if (req.url.endsWith('/embeddings')) { hits.embeddings = (hits.embeddings || 0) + 1;
    res.end(JSON.stringify({ object: 'list', data: [{ object: 'embedding', index: 0, embedding: [0.1, 0.2] }] })); return; }
  hits[b.model] = (hits[b.model] || 0) + 1;
  res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'OK ' + b.model } }],
    usage: { prompt_tokens: 3, completion_tokens: 3, total_tokens: 6 } }));
}); });
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mp = mock.address().port;
const data = '/tmp/nika-wave55'; fs.rmSync(data, { recursive: true, force: true });
const srv = spawn('node', ['src/server.js'], { cwd: new URL('..', import.meta.url).pathname,
  env: { ...process.env, PORT: '18455', NIKA_DATA: data, NIKA_WATCHERS: '0' }, stdio: 'pipe' });
const B = 'http://127.0.0.1:18455';
try {
  for (let i = 0; i < 60; i++) { try { const r = await fetch(B + '/healthz'); if (r.ok) break; } catch {}
    await new Promise(r => setTimeout(r, 250)); }
  const j = async (p, o = {}) => { const r = await fetch(B + p, o);
    return { r, j: await r.json().catch(() => ({})) }; };
  const post = (p, b, h = {}) => j(p, { method: 'POST',
    headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b || {}) });
  let jael=(await post('/api/clients',{id:'jael-ai',name:'Jael',kind:'native',classification_default:'public'})).j.token; ok('no auto Jael token file',!fs.existsSync(data+'/jael-ai-token.txt'));
  const chat = (model, classification = 'public', content = 'hi ' + Math.random()) =>
    post('/v1/chat/completions', { model, messages: [{ role: 'user', content }],
      nika: { classification } }, { Authorization: 'Bearer ' + jael });

  // /metrics is admin-gated: 401 unauthenticated, 403 inference-only token.
  let met = await fetch(B + '/metrics'); await met.text();
  ok('metrics 401 unauthenticated', met.status === 401);
  met = await fetch(B + '/metrics', { headers: { Authorization: 'Bearer ' + jael } }); await met.text();
  ok('metrics 403 inference-only token', met.status === 403);

  // Settings allowlist: unknown/internal keys rejected, nothing saved.
  let r = await post('/api/settings', { theme: 'dark', bogus_key_xyz: '1' });
  ok('settings unknown key 400', r.r.status === 400 && r.j.error?.code === 'unknown_setting');
  let settings = (await j('/api/settings')).j.settings;
  ok('settings unknown key: nothing saved (theme untouched)', settings.theme === 'system' && !('bogus_key_xyz' in settings));
  r = await post('/api/settings', { model_health: '{}' });
  ok('settings internal key 400', r.r.status === 400 && r.j.error?.code === 'unknown_setting');

  // Provider + discovery proposal (real ids for the seed check).
  await post('/api/providers', { id: 'mock', name: 'Mock',
    base_url: `http://127.0.0.1:${mp}/v1`, api_key: 'k' });
  await post('/api/providers/mock/terms',{approved_internal:true});
  let disc = await post('/api/discover', { provider_id: 'mock' });
  ok('discover proposals', disc.j.proposals_added >= 1);
  const props = (await j('/api/proposals')).j.proposals;
  const prop = props.find(p => p.model_id === 'mock/free-1') || props[0];
  ok('proposal has real id', !!prop?.id && !!prop?.model_id);

  // Base44 seed carries the real proposal + client ids; no relabelling.
  const page = await (await fetch(B + '/')).text();
  ok('seed contains real proposal id', page.includes('"id":"' + prop.id + '"')
    && page.includes(prop.model_id));
  ok('seed contains real client id', page.includes('"id":"jael-ai"'));
  ok('seed has no Sample->Live relabel', !page.includes('Sample data'));

  // Dismiss of a nonexistent proposal is an honest 404.
  r = await post('/api/proposals/no-such-proposal-id/dismiss', {});
  ok('dismiss nonexistent 404', r.r.status === 404 && r.j.error?.code === 'not_found');

  // Unknown-price paid is never drawn — even under a raised ceiling it
  // fails closed instead of being served at $0.
  await post('/api/settings', { paid_ceiling_usd: 5 });
  await post('/api/models', { id: 'mock/noprice-1', provider_id: 'mock',
    upstream_id: 'noprice-1', capacity_class: 'paid' });
  r = await chat('mock/noprice-1');
  console.log('UNKNOWN_PRICE_ONLY', r.r.status, r.j.error?.code,
    JSON.stringify(r.j.error?.eligibility?.excluded || {}));
  ok('unknown-price paid not drawn under $5 ceiling (403, upstream untouched)',
    r.r.status === 403 && !hits['noprice-1']);
  await post('/api/models', { id: 'mock/free-1', provider_id: 'mock',
    upstream_id: 'free-1', capacity_class: 'free' });
  r = await chat('mock/noprice-1');
  ok('unknown-price name maps to eligible free at $0, never the paid model',
    r.r.status === 200 && r.j.nika?.hub_model === 'mock/free-1'
    && r.j.nika?.cost_usd === 0 && !hits['noprice-1']);
  await post('/api/settings', { paid_ceiling_usd: 0 });
  r = await chat('mock/noprice-1');
  ok('unknown-price paid not drawn at $0 ceiling either',
    r.r.status === 200 && r.j.nika?.hub_model === 'mock/free-1' && !hits['noprice-1']);

  // Embeddings fail closed: no eligible (local) embedding model -> 403,
  // never a fabricated local-hash vector.
  r = await post('/v1/embeddings', { model: 'auto:free-first', input: 'secret',
    nika: { classification: 'confidential' } }, { Authorization: 'Bearer ' + jael });
  ok('embedding confidential fail-closed', r.r.status === 403
    && r.j.error?.code === 'local_only_unavailable' && !r.j.data
    && !JSON.stringify(r.j).includes('local-hash'));
  r = await post('/v1/embeddings', { model: 'auto:free-first', input: 'hello',
    nika: { classification: 'public' } }, { Authorization: 'Bearer ' + jael });
  ok('embedding no eligible model fail-closed (chat model is not an embedder)',
    r.r.status === 403 && r.j.error?.code === 'no_eligible_model' && !r.j.data);

  // reset-scope config: settings back to defaults, connections kept.
  await post('/api/settings', { theme: 'dark', paid_ceiling_usd: 7 });
  r = await post('/api/reset-scope', { scope: 'config' });
  ok('reset-scope needs confirm', r.r.status === 400 && r.j.error?.code === 'confirm_required');
  r = await post('/api/reset-scope', { scope: 'config', confirm: true });
  ok('reset-scope config ok + kept counts', r.r.status === 200 && r.j.scope === 'config'
    && r.j.kept.providers >= 1 && r.j.kept.models >= 2 && r.j.kept.clients >= 1);
  settings = (await j('/api/settings')).j.settings;
  ok('reset-scope config resets settings', settings.theme === 'system'
    && String(settings.paid_ceiling_usd) === '0');
  const provs = (await j('/api/providers')).j.providers;
  ok('reset-scope config keeps provider connection', provs.some(p => p.id === 'mock'));
  let models = await j('/v1/models', { headers: { Authorization: 'Bearer ' + jael } });
  ok('reset-scope config keeps models + client token', models.r.status === 200
    && models.j.data.some(m => m.id === 'mock/free-1'));
  ok('reset-scope config keeps proposals',
    (await j('/api/proposals')).j.proposals.some(p => p.id === prop.id));

  // reset-scope connections: providers/keys/models/clients gone,
  // settings kept, JAEL AI re-seeded with a fresh token.
  await post('/api/settings', { theme: 'dark', paid_ceiling_usd: 3, language: 'ru' });
  const oldJael = jael;
  r = await post('/api/reset-scope', { scope: 'connections', confirm: true });
  ok('reset-scope connections ok + removed counts', r.r.status === 200
    && r.j.scope === 'connections' && r.j.removed.providers >= 1 && r.j.removed.models >= 2);
  settings = (await j('/api/settings')).j.settings;
  ok('reset-scope connections keeps settings', settings.theme === 'dark'
    && String(settings.paid_ceiling_usd) === '3' && settings.language === 'ru');
  ok('reset-scope connections removes providers',
    (await j('/api/providers')).j.providers.length === 0);
  ok('reset-scope connections removes proposals',
    (await j('/api/proposals')).j.proposals.length === 0);
  const clients = (await j('/api/clients')).j.clients;
  ok('reset-scope connections re-seeds no agent',
    clients.length === 0);
  models = await j('/v1/models', { headers: { Authorization: 'Bearer ' + oldJael } });
  ok('reset-scope connections revokes old client token', models.r.status === 401);
  ok('reset-scope connections creates no token file',!fs.existsSync(data+'/jael-ai-token.txt'));
  jael=(await post('/api/clients',{id:'jael-ai',name:'Jael',kind:'native',classification_default:'public'})).j.token;
  models = await j('/v1/models', { headers: { Authorization: 'Bearer ' + jael } });
  ok('explicit new client token, no models approved',
    models.r.status === 200 && !!models.j.empty_message
    && !models.j.data.some(m => m.id === 'mock/free-1'));

  r = await post('/api/reset-scope', { scope: 'everything', confirm: true });
  ok('reset-scope invalid scope 400', r.r.status === 400 && r.j.error?.code === 'invalid_scope');
} finally {
  srv.kill(); mock.close();
}
console.log(`wave55: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
