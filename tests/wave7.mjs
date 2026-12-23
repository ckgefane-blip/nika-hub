import './console-auth.mjs';
import fs from 'fs'; import { spawn } from 'child_process';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
fs.rmSync('/tmp/nika-test7', { recursive: true, force: true });
const cwd = new URL('..', import.meta.url).pathname;
const srv = spawn('node', ['src/server.js'], { cwd,
  env: { ...process.env, PORT: '18321', NIKA_DATA: '/tmp/nika-test7' }, stdio: 'pipe' });
await new Promise(r => setTimeout(r, 900));
const B = 'http://127.0.0.1:18321';
const j = async (p, o = {}) => { const r = await fetch(B + p, o);
  return { r, j: await r.json().catch(() => ({})) }; };
const post = (p, b, h = {}) => j(p, { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b || {}) });

// v2 shell: top groups, sub-tabs, logo, search, status pills
const home = await (await fetch(B + '/legacy')).text();
for (const g of ['COMMAND', 'CAPACITY', 'ROUTING', 'CLIENTS', 'TRUST & SYSTEM'])
  ok('v2 top group ' + g, home.includes("['" + g + "'"));
for (const p of ['Command Center', 'Live Traffic', 'Insights', 'Providers & Keys',
  'Models & Catalog', 'Model Studio', 'Routing & Policies', 'Quality Lab',
  'Reliability Center', 'Discovery', 'Capacity & Quota', 'Agents & Integrations', 'Access & Budgets',
  'Security & Audit', 'Settings & System'])
  ok('page reachable ' + p, home.includes("'" + p + "'"));
ok('logo asset in shell', home.includes('/logo-dark.png'));
ok('global search', home.includes('globalsearch') && home.includes('globalSearch'));
ok('status pills', home.includes('p-health') && home.includes('Paid ceiling')
  && home.includes('p-inbox'));
ok('decision inbox + evidence drawer', home.includes('Decision inbox')
  && home.includes('EVIDENCE CARD') && home.includes('function evidence'));
ok('discovery inbox tabs + filters', home.includes('Discovery inbox')
  && home.includes('All classes'));
ok('route explainer dry run UI', home.includes('Route explainer')
  && home.includes('/api/route-explain'));
ok('request trace drawer', home.includes('traceDrawer') && home.includes('REQUEST TRACE'));
ok('external paused banner', home.includes('All external routing is paused')
  && home.includes('togglePause'));
ok('ledger L1-L8 UI', home.includes('Capacity ledger') && home.includes('Stocks and flows'));
ok('no illustrative figures', !/412\.6|1,284|99\.2%|96\.4M|21,906|Design preview|illustrative/.test(home));
ok('existing functions preserved', ['presetCard', 'connectPreset', 'drawWizard',
  'saveAgent', 'repair', 'rollback', 'runSuite', 'setLang', 'loadJael']
  .every(f => home.includes(f)));
for (const logo of ['/logo-dark.png', '/logo-light.png']) {
  const r = await fetch(B + logo);
  ok('serves ' + logo, r.status === 200
    && (r.headers.get('content-type') || '').includes('image/png'));
}
// real APIs behind the new UI
let ov = await j('/api/overview');
ok('overview paused state real', ov.j.external_routing_paused === false
  && ov.j.ledger.lines.length === 8 && ov.j.jael?.id === 'jael-ai');
let presets = await j('/api/connect/presets');
ok('connect flow 93 cards data', presets.j.presets.length === 93);
// approved free model, then pause external routing: inference must fail closed
await post('/api/providers', { id: 'w7prov', name: 'W7', base_url: 'http://127.0.0.1:9/v1' });
await post('/api/models', { id: 'w7prov/m1', provider_id: 'w7prov', upstream_id: 'm1',
  display_name: 'W7 Free', capacity_class: 'free' });
let rx = await j('/api/route-explain?model=auto:free-first&classification=public');
ok('route explain ranks free model', rx.j.ranked.some(x => x.id === 'w7prov/m1')
  && rx.j.dry_run === true);
await post('/api/settings', { external_routing_paused: 1 });
ov = await j('/api/overview');
ok('pause persisted in overview', ov.j.external_routing_paused === true);
rx = await j('/api/route-explain?model=auto:free-first&classification=public');
ok('route explain excludes external when paused',
  !rx.j.ranked.some(x => x.id === 'w7prov/m1')
  && rx.j.excluded.some(x => x.id === 'w7prov/m1' && /paused/.test(x.reason)));
const token = fs.readFileSync('/tmp/nika-test7/jael-ai-token.txt', 'utf8').trim();
let chat = await post('/v1/chat/completions',
  { model: 'auto:free-first', messages: [{ role: 'user', content: 'hi' }],
    nika: { classification: 'public' } }, { Authorization: 'Bearer ' + token });
ok('paused inference blocked 403', chat.r.status === 403
  && chat.j.error?.code === 'external_routing_paused');
await post('/api/settings', { external_routing_paused: 0 });
rx = await j('/api/route-explain?model=auto:free-first&classification=confidential');
ok('confidential excludes free (local-only)',
  rx.j.excluded.some(x => x.id === 'w7prov/m1' && /local-only/.test(x.reason)));
console.log(`\nWave7: ${pass} passed, ${fail} failed`);
srv.kill();
process.exit(fail ? 1 : 0);
