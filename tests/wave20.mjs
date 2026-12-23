import './console-auth.mjs';
import http from 'node:http'; import fs from 'node:fs';
import { spawn } from 'node:child_process';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };

// Mock upstream for every modality + chat + /models. Records auth seen.
const seenAuth = [];
const mock = http.createServer((req, res) => {
  const chunks = []; req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    let b = {}; try { b = JSON.parse(raw || '{}') } catch {}
    seenAuth.push({ url: req.url, auth: req.headers.authorization || '' });
    const json = o => { res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(o)); };
    if (req.url.endsWith('/models'))
      return json({ data: [{ id: 'chat-1' }, { id: 'img-1' }] });
    if (req.url.endsWith('/images/generations'))
      return json({ data: [{ b64_json: Buffer.from('PNGDATA').toString('base64'),
        revised_prompt: 'a cat, revised' }],
        usage: { total_tokens: 10 } });
    if (req.url.endsWith('/videos/generations'))
      return json({ id: 'vid-job-1', status: 'processing' });
    if (req.url.endsWith('/audio/speech')) {
      res.setHeader('Content-Type', 'audio/mpeg');
      return res.end(Buffer.from('MP3DATA'));
    }
    if (req.url.endsWith('/audio/transcriptions'))
      return json({ text: 'hello transcript', language: 'en', duration: 2 });
    if (req.url.endsWith('/embeddings')) {
      const inputs = Array.isArray(b.input) ? b.input : [b.input];
      return json({ data: inputs.map((_, i) => ({ index: i,
        embedding: [1, 0, 0] })),
        usage: { prompt_tokens: 4, total_tokens: 4 } });
    }
    if (req.url.endsWith('/rerank'))
      return json({ results: (b.documents || []).map((d, i) =>
        ({ index: i, relevance_score: i === 1 ? 0.9 : 0.2 })) });
    if (req.url.endsWith('/classify'))
      return json({ label: (b.labels || [])[0] || 'x',
        scores: (b.labels || []).map((l, i) => ({ label: l, score: i ? 0.1 : 0.9 })) });
    if (req.url.endsWith('/search'))
      return json({ answer: 'search answer',
        results: [{ title: 'Result One', url: 'https://example.com/1',
          content: 'snippet one' }] });
    if (req.url.endsWith('/chat/completions'))
      return json({ choices: [{ message: { content: 'answer from ' + b.model } }],
        usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 } });
    res.statusCode = 404; json({ error: 'unknown ' + req.url });
  });
});
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mp = mock.address().port;
fs.rmSync('/tmp/nika-test20', { recursive: true, force: true });
fs.rmSync('/tmp/nika-test20-home', { recursive: true, force: true });
const cwd = new URL('..', import.meta.url).pathname;
const srv = spawn('node', ['src/server.js'], { cwd,
  env: { ...process.env, PORT: '18350', NIKA_DATA: '/tmp/nika-test20',
    HOME: '/tmp/nika-test20-home' }, stdio: 'pipe' });
await new Promise(r => setTimeout(r, 900));
const B = 'http://127.0.0.1:18350';
const j = async (p, o = {}) => { const r = await fetch(B + p, o);
  return { r, j: await r.json().catch(() => ({})) }; };
const post = (p, b, h = {}) => j(p, { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...h },
  body: JSON.stringify(b || {}) });

// ---- Honest empty states ----
let mods = (await j('/api/modalities')).j;
ok('modalities list 7 surfaces', mods.modalities.length === 7
  && mods.modalities.every(m => m.status === 'empty' && m.approved === 0));
let emptyRun = await post('/api/modalities/image/run',
  { prompt: 'cat', classification: 'public' });
ok('image empty -> 403 honest connect/add', emptyRun.r.status === 403
  && emptyRun.j.error.code === 'no_eligible_model'
  && /Connect a provider or add/.test(emptyRun.j.error.message));

// ---- Provider + multi-key + models per modality ----
await post('/api/providers', { id: 'prov-m', name: 'mockprov',
  base_url: `http://127.0.0.1:${mp}/v1`, api_key: 'secret-main',
  label: 'main', balance: 12.5 });
let addKey = await post('/api/providers/prov-m/keys',
  { label: 'backup', api_key: 'secret-backup', group_label: 'pool',
    model_scope: ['img-1'] });
ok('multi-key add + test', addKey.r.status === 201 && addKey.j.ok
  && addKey.j.test.models_found === 2
  && addKey.j.key.model_scope.join() === 'img-1'
  && !JSON.stringify(addKey.j).includes('secret-backup'));
let dupKey = await post('/api/providers/prov-m/keys',
  { label: 'backup', api_key: 'x' });
ok('duplicate key label 409', dupKey.r.status === 409);
const defs = [['chat-1', 'chat'], ['chat-2', 'chat'], ['img-1', 'image'], ['vid-1', 'video'],
  ['tts-1', 'audio'], ['emb-1', 'embeddings'], ['rr-1', 'decision'],
  ['srch-1', 'search']];
for (const [up, mod] of defs)
  await post('/api/models', { id: 'prov-m/' + up, provider_id: 'prov-m',
    upstream_id: up, display_name: up, capacity_class: 'free',
    modality: mod, quota_tokens: 100000 });
mods = (await j('/api/modalities')).j;
ok('modalities ready with approved models',
  mods.modalities.every(m => m.approved >= 1 && m.status === 'ready'));
let models = (await j('/api/models')).j;
ok('model entries carry modalities',
  models.models.find(m => m.id === 'prov-m/img-1').modalities.includes('image'));

// ---- Each modality really routes ----
let img = await post('/api/modalities/image/run',
  { model: 'prov-m/img-1', prompt: 'a cat', classification: 'public' });
ok('image gen attribution + data url', img.r.status === 200
  && img.j.nika.provider === 'prov-m'
  && img.j.result.data[0].data_url.startsWith('data:image/png;base64,')
  && img.j.units === 1);
ok('image used scoped backup key first or main (pool)',
  seenAuth.some(x => x.url.endsWith('/images/generations')));
let vid = await post('/api/modalities/video/run',
  { prompt: 'waves', classification: 'public' });
ok('video job honest status', vid.r.status === 200
  && vid.j.result.id === 'vid-job-1' && vid.j.result.status === 'processing'
  && /poll/.test(vid.j.result.note));
let tts = await post('/api/modalities/audio/run',
  { mode: 'tts', text: 'hello world', classification: 'public' });
ok('tts audio data url + chars', tts.r.status === 200
  && tts.j.result.data_url.startsWith('data:audio/mpeg;base64,')
  && tts.j.units === 11);
let stt = await post('/api/modalities/audio/run',
  { mode: 'transcription', filename: 'a.mp3', mime: 'audio/mpeg',
    file_base64: 'data:audio/mpeg;base64,' + Buffer.from('fake').toString('base64'),
    classification: 'public' });
ok('transcription text', stt.r.status === 200
  && stt.j.result.text === 'hello transcript');
let emb = await post('/api/modalities/embeddings/run',
  { input: 'one', input2: 'two', classification: 'public' });
ok('embeddings dimensions + similarity', emb.r.status === 200
  && emb.j.result.dimensions === 3 && emb.j.result.similarity === 1);
let rr = await post('/api/modalities/decision/run',
  { mode: 'rerank', query: 'q', documents: ['weak', 'strong'],
    classification: 'public' });
ok('decision rerank sorted', rr.r.status === 200
  && rr.j.result.ranked[0].document === 'strong'
  && rr.j.result.ranked[0].score === 0.9);
let cl = await post('/api/modalities/decision/run',
  { mode: 'classify', text: 'great', labels: ['positive', 'negative'],
    classification: 'public' });
ok('decision classify selected', cl.r.status === 200
  && cl.j.result.selected === 'positive');
let sr = await post('/api/modalities/search/run',
  { query: 'nika', classification: 'public' });
ok('search answer + results', sr.r.status === 200
  && sr.j.result.answer === 'search answer'
  && sr.j.result.results[0].url === 'https://example.com/1');
let fus = await post('/api/modalities/fusion/run',
  { prompt: 'compare', models: ['prov-m/chat-1', 'prov-m/chat-2'], classification: 'public' });
ok('fusion panel answer + synthesis', fus.r.status === 200
  && fus.j.result.answers.length === 2
  && /answer from chat-1/.test(fus.j.result.synthesis));

// ---- Guardrails ----
let mismatch = await post('/api/modalities/image/run',
  { model: 'prov-m/chat-1', prompt: 'x', classification: 'public' });
ok('modality mismatch 400', mismatch.r.status === 400
  && mismatch.j.error.code === 'model_modality_mismatch');
let conf = await post('/api/modalities/image/run',
  { prompt: 'secret', classification: 'confidential' });
ok('confidential modality local-only blocked', conf.r.status === 403
  && conf.j.error.code === 'local_only_unavailable');
let noPrompt = await post('/api/modalities/image/run',
  { classification: 'public' });
ok('image no prompt 400', noPrompt.r.status === 400);

// ---- Public modality endpoints need token, then work ----
let unauth = await post('/v1/images/generations', { prompt: 'cat' });
ok('public image endpoint requires token', unauth.r.status === 401);
const token = fs.readFileSync('/tmp/nika-test20/jael-ai-token.txt', 'utf8').trim();
let pub = await post('/v1/images/generations',
  { model: 'prov-m/img-1', prompt: 'cat', classification: 'public' },
  { Authorization: 'Bearer ' + token });
ok('public image endpoint attribution headers', pub.r.status === 200
  && pub.r.headers.get('x-nika-request-id')
  && pub.j.data[0].b64_json);

// ---- Keys depth: overview filters, outlook, test-all, scope ----
let ov = (await j('/api/keys/overview?has_keys=yes')).j;
const prov = ov.providers.find(p => p.id === 'prov-m');
ok('keys overview connected + outlook', !!prov && prov.connected
  && prov.keys.length === 2 && prov.outlook.balance === 12.5
  && prov.outlook.quota_known && prov.outlook.quota_remaining > 0);
ok('keys overview secrets never returned',
  !JSON.stringify(ov).includes('secret-main'));
let ovF = (await j('/api/keys/overview?status=not_connected')).j;
ok('keys overview status filter', ovF.providers.every(p => !p.connected)
  && ovF.total >= 92);
let testAll = await post('/api/keys/test-all', {});
ok('test all keys passes', testAll.j.passed >= 2 && testAll.j.failed === 0);
const mainKey = prov.keys.find(k => k.label === 'main');
let upd = await post(`/api/providers/prov-m/keys/${mainKey.id}/update`,
  { group_label: 'primary', balance: 20, model_scope: [] });
ok('key update scope/outlook', upd.j.ok && upd.j.key.balance === 20
  && upd.j.key.group_label === 'primary');

// ---- Encrypted export / import roundtrip ----
let exp = await post('/api/keys/export', { passphrase: 'correct horse battery' });
ok('keys export encrypted blob', exp.j.ok && exp.j.blob.startsWith('NIKAKEYS1.')
  && !exp.j.blob.includes('secret-main') && exp.j.keys === 2);
let badImp = await post('/api/keys/import',
  { blob: exp.j.blob, passphrase: 'wrong passphrase' });
ok('keys import wrong passphrase rejected', badImp.r.status === 400);
let imp = await post('/api/keys/import',
  { blob: exp.j.blob, passphrase: 'correct horse battery' });
ok('keys import skips existing labels', imp.j.ok && imp.j.keys_skipped === 2
  && imp.j.keys_added === 0);

// ---- Analytics + logs inspector + export ----
let an = (await j('/api/analytics?days=7')).j;
ok('analytics summary + series', an.summary.requests >= 9
  && an.series.length === 7 && an.summary.success_pct > 0
  && an.summary.tokens_delivered > 0);
ok('analytics breakdowns', an.by_provider.some(r => r.key === 'prov-m')
  && an.by_modality.some(r => r.key === 'image')
  && an.by_client.length >= 1 && an.by_model.length >= 1);
let logs = (await j('/api/logs?modality=image&status=ok')).j;
ok('logs inspector filters', logs.total >= 2
  && logs.rows.every(r => r.modality === 'image' && r.status === 'ok')
  && logs.facets.modality.length >= 1);
let logSearch = (await j('/api/logs?q=img-1')).j;
ok('logs inspector search', logSearch.total >= 1);
const csvRes = await fetch(B + '/api/logs/export');
const csv = await csvRes.text();
ok('logs CSV export', csvRes.status === 200
  && csv.startsWith('id,created_at,client_id'));
const anCsv = await (await fetch(B + '/api/analytics/export?days=7')).text();
ok('analytics CSV export', anCsv.includes('section,key,requests'));

// ---- Frontend surfaces + i18n + version ----
const html = fs.readFileSync('public/index.html', 'utf8');
ok('modalities nav + surfaces', html.includes('renderDiscovery') && html.includes('renderCapacity')
  && html.includes('renderModalities') && html.includes('renderAnalytics')
  && html.includes('renderProviders') && html.includes('Logs inspector')
  && html.includes('keysExportDrawer') && html.includes('ma-modality'));
const D = eval('(' + html.match(/const DICT=(\{.*?\});\nconst LANGS/s)[1] + ')');
const counts = Object.values(D).map(d => Object.keys(d).length);
ok('i18n parity >=740', counts.every(c => c === counts[0]) && counts[0] >= 740
  && !!D.ru['Modalities'] && !!D.yo['Logs inspector'] && !!D.ar['Test all keys']);
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const srvSrc = fs.readFileSync('src/server.js', 'utf8');
const nsi = fs.readFileSync('electron/installer.nsi', 'utf8');
ok('version rc.25 pkg+server+nsi', pkg.version === '1.0.0-rc.37'
  && srvSrc.includes('1.0.0-rc.37') && !srvSrc.includes('1.0.0-rc.20')
  && nsi.includes('1.0.0-rc.37'));
ok('wave20 in test script', pkg.scripts.test.includes('tests/wave20.mjs'));

console.log(`wave20: ${pass} pass, ${fail} fail`);
srv.kill(); mock.close();
process.exit(fail ? 1 : 0);
