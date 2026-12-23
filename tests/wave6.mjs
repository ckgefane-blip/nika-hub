import './console-auth.mjs';
import http from 'http'; import fs from 'fs'; import { spawn } from 'child_process';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
// mock upstream
const mock = http.createServer((req, res) => {
  let d = ''; req.on('data', c => d += c); req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'w6-1' }] }));
    res.end(JSON.stringify({ choices: [{ message: { content: 'OK' } }],
      usage: { prompt_tokens: 2, completion_tokens: 2, total_tokens: 4 } }));
  });
});
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mp = mock.address().port;
fs.rmSync('/tmp/nika-test6', { recursive: true, force: true });
const env = { ...process.env, PORT: '18320', NIKA_DATA: '/tmp/nika-test6',
  NIKA_PRESET_BASE_URL_OVERRIDES: JSON.stringify({ groq: `http://127.0.0.1:${mp}/v1` }) };
const cwd = new URL('..', import.meta.url).pathname;
let srv = spawn('node', ['src/server.js'], { cwd, env, stdio: 'pipe' });
await new Promise(r => setTimeout(r, 900));
const B = 'http://127.0.0.1:18320';
const j = async (p, o = {}) => { const r = await fetch(B + p, o);
  return { r, j: await r.json().catch(() => ({})) }; };
const post = (p, b) => j(p, { method: 'POST',
  headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) });
// wizard initial state + UI present
let w = await j('/api/wizard');
ok('wizard starts step0 not done/skipped', w.j.step === 0 && !w.j.done && !w.j.skipped);
ok('wizard steps list', w.j.steps.length === 6 && w.j.steps[0] === 'welcome'
  && w.j.steps[5] === 'jael-token');
ok('wizard derived JAEL AI token ready', w.j.derived.jael_token_ready === true);
let home = await (await fetch(B + '/legacy')).text();
ok('wizard UI in console', home.includes('First-run setup') && home.includes('Skip for now')
  && home.includes('Connect first provider') && home.includes('maybeWizard'));
// skip persists across restart
await post('/api/wizard', { skipped: true, step: 2, completed: ['welcome'] });
w = await j('/api/wizard');
ok('wizard skip + step persisted', w.j.skipped === true && w.j.step === 2
  && w.j.completed.includes('welcome'));
srv.kill(); await new Promise(r => setTimeout(r, 400));
srv = spawn('node', ['src/server.js'], { cwd, env, stdio: 'pipe' });
await new Promise(r => setTimeout(r, 900));
w = await j('/api/wizard');
ok('wizard state survives restart', w.j.skipped === true && w.j.step === 2);
// reset + full flow: connect -> discover -> add -> test chat -> token -> done
await post('/api/wizard/reset', {});
w = await j('/api/wizard');
ok('wizard reset', w.j.step === 0 && !w.j.skipped && !w.j.done);
let conn = await post('/api/connect/groq', { api_key: 'w6-key', terms_reviewed: true });
ok('wizard connect step works', conn.j.ok === true && conn.j.proposals_added >= 1);
w = await j('/api/wizard');
ok('wizard derived connected+proposals', w.j.derived.connected >= 1 && w.j.derived.proposals >= 1);
let props = await j('/api/proposals');
await post('/api/proposals/' + props.j.proposals[0].id + '/add', {});
w = await j('/api/wizard');
ok('wizard derived approved model', w.j.derived.models >= 1);
let tc = await post('/api/wizard/test-chat', { prompt: 'Reply with OK' });
ok('wizard test chat ok + attribution', tc.j.ok === true && tc.j.answer === 'OK'
  && tc.j.nika?.provider === 'groq');
w = await j('/api/wizard');
ok('wizard test-chat completed recorded', w.j.completed.includes('test-chat'));
let tok = await j('/api/wizard/jael-token');
ok('wizard JAEL AI token ready, value not exposed', tok.j.ready === true
  && tok.j.path === 'data/jael-ai-token.txt' && !JSON.stringify(tok.j).includes('nika_'));
await post('/api/wizard', { step: 5, done: true, completed: ['jael-token'] });
w = await j('/api/wizard');
ok('wizard done persisted', w.j.done === true && w.j.step === 5);
// catalog wave6: ai21 verified, 5 honest setup-needed remain
let cat = await j('/api/catalog');
const byId = Object.fromEntries(cat.j.presets.map(p => [p.id, p]));
const verified = cat.j.presets.filter(p => p.verified).length;
console.log('catalog verified:', verified, '/93');
ok('catalog 88/93 verified', verified === 88);
ok('ai21 verified limited_time_paid with evidence', byId.ai21.verified === 1
  && byId.ai21.capacity_class === 'limited_time_paid'
  && (byId.ai21.evidence_url || '').includes('docs.ai21.com'));
for (const id of ['baidu-qianfan', 'lambda', 'lepton', 'glhf', 'kluster'])
  ok(id + ' honest setup-needed wave6', byId[id].verified === 0
    && /wave6 recheck/.test(byId[id].setup_reason || ''));
ok('glhf points to Synthetic', /Synthetic/.test(byId.glhf.setup_reason));
// installer artifacts
const nsi = fs.readFileSync(cwd + 'electron/installer.nsi', 'utf8');
ok('NSIS script complete', nsi.includes('MUI_PAGE_WELCOME')
  && nsi.includes('WriteUninstaller') && nsi.includes('win-unpacked')
  && nsi.includes('NOT deleted'));
const cfg = JSON.parse(fs.readFileSync(cwd + 'electron/electron-builder.json', 'utf8'));
ok('electron-builder config valid', cfg.appId === 'cc.otsi.nika-ai-hub'
  && cfg.win.target[0].target === 'nsis' && cfg.nsis.oneClick === false);
const guide = fs.readFileSync(cwd + 'docs/WINDOWS-INSTALLER.md', 'utf8');
ok('windows installer guide exact steps', guide.includes('makensis electron\\installer.nsi')
  && guide.includes('signtool') && guide.includes('SmartScreen'));
// perf evidence recorded
const perf = JSON.parse(fs.readFileSync(cwd + 'docs/perf-evidence.json', 'utf8'));
ok('perf evidence 5000 soak 0 errors', perf.soak.requests === 5000
  && perf.soak.errors === 0 && perf.startup_ms_to_healthz > 0
  && perf.rss_mb_after_soak > 0);
srv.kill(); mock.close();
console.log(`\nWave6: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
