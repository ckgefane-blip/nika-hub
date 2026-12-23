import './console-auth.mjs';
import http from 'http';import fs from 'fs';import path from 'path';import {spawn} from 'child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n)};
// Mock upstream: key-enforcing. good-key works, anything else 401.
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 const auth=req.headers.authorization||'';
 if(req.url.endsWith('/models')){
  if(auth!=='Bearer good-key'&&auth!=='Bearer rotated-key'){res.statusCode=401;res.end(JSON.stringify({error:{message:'invalid api key'}}));return}
  res.end(JSON.stringify({data:[{id:'w4-1'},{id:'w4-2'}]}));return}
 if(b.model==='always-bad'){res.statusCode=500;res.end(JSON.stringify({error:{message:'boom'}}));return}
 res.setHeader('Content-Type','application/json');
 res.end(JSON.stringify({choices:[{message:{content:'OK '+b.model}}],usage:{prompt_tokens:2,completion_tokens:2,total_tokens:4}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
fs.rmSync('/tmp/nika-test4',{recursive:true,force:true});
fs.rmSync('/tmp/nika-home4',{recursive:true,force:true});
// fake installed client config (Claude Code) under fake home
fs.mkdirSync('/tmp/nika-home4/.claude',{recursive:true});
fs.writeFileSync('/tmp/nika-home4/.claude/settings.json',JSON.stringify({original:true}));
const env={...process.env,PORT:'18318',NIKA_DATA:'/tmp/nika-test4',NIKA_CLIENT_HOME:'/tmp/nika-home4',
 NIKA_PRESET_BASE_URL_OVERRIDES:JSON.stringify({groq:`http://127.0.0.1:${mp}/v1`,cerebras:`http://127.0.0.1:${mp}/v1`})};
const srv=spawn('node',['src/server.js'],{cwd:new URL('..',import.meta.url).pathname,env,stdio:'pipe'});
await new Promise(r=>setTimeout(r,900));
const B='http://127.0.0.1:18318';const token=fs.readFileSync('/tmp/nika-test4/jael-ai-token.txt','utf8');
const j=async(p,o={})=>{const r=await fetch(B+p,o);return{r,j:await r.json().catch(()=>({}))}};
const H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const post=(p,b,h=H)=>j(p,{method:'POST',headers:h,body:JSON.stringify(b||{})});

// 1. Connect flow
let presets=await j('/api/connect/presets');
ok('connect presets 93 with get-key links',presets.j.presets.length===93&&presets.j.presets.find(x=>x.id==='groq').get_key_url.startsWith('http'));
ok('connect preset no manual url needed',presets.j.presets.find(x=>x.id==='groq').account_specific===false);
ok('account-specific flagged',presets.j.presets.find(x=>x.id==='azure-openai').account_specific===true);
let bad=await post('/api/connect/groq',{api_key:'wrong-key'});
ok('connect bad key honest failure',bad.j.ok===false&&bad.j.stage==='auth'&&!!bad.j.hint);
let good=await post('/api/connect/groq',{api_key:'good-key'});
ok('connect good key success+discover',good.j.ok===true&&good.j.models_found===2&&good.j.proposals_added===2);
ok('connect key never returned',!JSON.stringify(good.j).includes('good-key')&&good.j.key.key.includes('vault'));
let props=await j('/api/proposals');
ok('discovered proposals await Add model',props.j.proposals.some(x=>x.model_id==='groq/w4-1'));
await post('/api/proposals/'+props.j.proposals.find(x=>x.model_id==='groq/w4-1').id+'/add',{});
let models=await j('/v1/models',{headers:H});
ok('added model in dropdown',models.j.data.some(x=>x.id==='groq/w4-1'));
let keys=await j('/api/providers/groq/keys');
ok('keys masked metadata',keys.j.keys.length>=1&&!JSON.stringify(keys.j).includes('good-key'));
const keyId=keys.j.keys[0].id;
let rot=await post(`/api/providers/groq/keys/${keyId}/rotate`,{api_key:'rotated-key'});
ok('key rotate + retest',rot.j.ok===true&&rot.j.rotated===true);
let tst=await post('/api/connect/groq/test',{});
ok('connect test endpoint',tst.j.ok===true);
let noKey=await post('/api/connect/cerebras',{});
ok('connect requires owner key',noKey.r.status===400);
let del=await j(`/api/providers/groq/keys/${keyId}`,{method:'DELETE'});
ok('key remove',del.j.removed===true);
let presets2=await j('/api/connect/presets');
ok('disconnected after last key removed',presets2.j.presets.find(x=>x.id==='groq').connected===false);
// reconnect for routing tests
await post('/api/connect/groq',{api_key:'good-key'});

// catalog verification tranche
let cat=await j('/api/catalog');
ok('catalog verified >=45/93 (45 Wave 4, 86 Wave 5)',cat.j.presets.filter(x=>x.verified).length>=45);
ok('evidence recorded for new verified',cat.j.presets.filter(x=>x.verified&&x.evidence_url).length>=27);
ok('endpoint fixes applied',cat.j.presets.find(x=>x.id==='novita').base_url==='https://api.novita.ai/openai'
 &&cat.j.presets.find(x=>x.id==='perplexity').base_url.includes('orchestrator'));
ok('scaleway/requesty classes honest',cat.j.presets.find(x=>x.id==='scaleway').capacity_class==='limited_time_paid'
 &&cat.j.presets.find(x=>x.id==='requesty').capacity_class==='free');

// 3. Reliability: idempotency, sticky, retry budget, circuit, tracing, metrics
let chatBody={model:'groq/w4-1',messages:[{role:'user',content:'idem test'}],nika:{classification:'public'}};
let c1=await j('/v1/chat/completions',{method:'POST',headers:{...H,'Idempotency-Key':'k-1'},body:JSON.stringify(chatBody)});
let c2=await j('/v1/chat/completions',{method:'POST',headers:{...H,'Idempotency-Key':'k-1'},body:JSON.stringify(chatBody)});
ok('idempotency replay no re-charge',c2.r.headers.get('x-nika-idempotent-replay')==='true'&&c2.j.nika.request_id===c1.j.nika.request_id);
let c3=await j('/v1/chat/completions',{method:'POST',headers:{...H,'Idempotency-Key':'k-1'},body:JSON.stringify({...chatBody,messages:[{role:'user',content:'different'}]})});
ok('idempotency conflict 409',c3.r.status===409);
ok('attempts header',c1.r.headers.get('x-nika-attempts')==='1');
// sticky: add second model, session sticks to first-served
await post('/api/proposals/'+(await j('/api/proposals')).j.proposals.find(x=>x.model_id==='groq/w4-2').id+'/add',{});
let s1=await j('/v1/chat/completions',{method:'POST',headers:{...H,'X-NIKA-Session':'sess-1'},body:JSON.stringify({model:'auto:free-first',messages:[{role:'user',content:'sticky 1'}],nika:{classification:'public'}})});
let s2=await j('/v1/chat/completions',{method:'POST',headers:{...H,'X-NIKA-Session':'sess-1'},body:JSON.stringify({model:'auto:free-first',messages:[{role:'user',content:'sticky 2'}],nika:{classification:'public'}})});
ok('sticky session same model',s1.j.nika.hub_model===s2.j.nika.hub_model&&s2.j.nika.session_id==='sess-1');
// circuit breaker: bad provider model, threshold 3
await post('/api/providers',{id:'badp',name:'BadP',base_url:`http://127.0.0.1:${mp}/v1`});
await post('/api/models',{id:'badp/always-bad',provider_id:'badp',upstream_id:'always-bad',capacity_class:'free'});
for(let i=0;i<3;i++)await post('/v1/chat/completions',{model:'badp/always-bad',messages:[{role:'user',content:'cb '+i}],nika:{classification:'public'}});
let rel=await j('/api/reliability');
ok('circuit opens after threshold',rel.j.circuits.badp?.state==='open');
let cb=await post('/v1/chat/completions',{model:'badp/always-bad',messages:[{role:'user',content:'cb blocked'}],nika:{classification:'public'}});
ok('open circuit candidate not drawn (maps eligible)',cb.r.status===200&&cb.j.nika?.provider!=='badp');
let rst=await post('/api/reliability/circuits/badp/reset',{});
ok('circuit reset',rst.j.circuit==='closed');
// retry budget: max_attempts=1 with failing first candidate via direct model list is single;
// use budget 0ms + auto over bad+good: first attempt still runs, second blocked by budget
await post('/api/settings',{circuit_threshold:99});
let rb=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'budget '+Date.now()}],nika:{classification:'public',retry_budget_ms:0,max_attempts:1}});
ok('retry budget caps attempts',rb.r.headers.get('x-nika-attempts')==='1'||rb.r.status===502);
// tracing detail
let traffic=await j('/api/traffic');
let trace=await j('/api/traffic/'+traffic.j.requests[0].id);
ok('trace attempts timeline',Array.isArray(trace.j.attempts)&&trace.j.request.id===traffic.j.requests[0].id);
// prometheus: admin-gated — 401 unauthenticated, format only with console token
let metUnauth=await fetch(B+'/metrics');await metUnauth.text();
ok('metrics 401 unauthenticated',metUnauth.status===401);
const consoleTok=(await (await fetch(B+'/')).text()).match(/name="nika-console-token" content="([^"]+)"/)?.[1];
let met=await fetch(B+'/metrics',{headers:{'x-nika-console-token':consoleTok}});const metText=await met.text();
ok('prometheus metrics format',met.status===200&&met.headers.get('content-type').includes('version=0.0.4')
 &&metText.includes('# TYPE nika_requests_total counter')&&metText.includes('nika_request_latency_ms_bucket')
 &&metText.includes('nika_paid_ceiling_usd 0'));

// 4. Local clients detect/import/repair/rollback + MCP
let det=await j('/api/clients/detect');
ok('detect studio #1 + claude-code config',det.j.clients[0].id==='jael-ai'
 &&det.j.clients.find(x=>x.id==='claude-code').installed===true
 &&det.j.clients.find(x=>x.id==='claude-code').config_exists===true);
ok('detect honest not-installed',det.j.clients.some(x=>x.installed===false));
let imp=await post('/api/clients/detect/import',{ids:['claude-code']});
ok('Detected not auto-connected; user choice; any-provider',det.j.clients.find(x=>x.id==='claude-code').status!=='connected'&&det.j.clients.find(x=>x.id==='claude-code').provider_choice==='any');
let rep=await post('/api/clients/claude-code/repair',{dry_run:false});
ok('repair after model: repaired/connected',rep.j.repaired===true&&rep.j.status==='connected');
ok('config written to hub after model',JSON.parse(fs.readFileSync('/tmp/nika-home4/.claude/settings.json','utf8')).env.ANTHROPIC_BASE_URL.includes('127.0.0.1'));
let roll=await post('/api/clients/claude-code/rollback',{});
ok('rollback restores original',roll.j.rolled_back===true
 &&JSON.parse(fs.readFileSync('/tmp/nika-home4/.claude/settings.json','utf8')).original===true);
// MCP
let mcpInfo=await j('/mcp');ok('mcp info tools',mcpInfo.j.tools.length===5);
let mcpNoAuth=await post('/mcp',{jsonrpc:'2.0',id:1,method:'tools/list'},{'Content-Type':'application/json'});
ok('mcp requires token',mcpNoAuth.j.error?.code===-32001);
let mcpInit=await post('/mcp',{jsonrpc:'2.0',id:1,method:'initialize',params:{}});
ok('mcp initialize',mcpInit.j.result.serverInfo.name==='NIKA AI HUB');
let mcpList=await post('/mcp',{jsonrpc:'2.0',id:2,method:'tools/list'});
ok('mcp tools/list',mcpList.j.result.tools.some(t=>t.name==='nika_chat'));
let mcpCap=await post('/mcp',{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'nika_capacity',arguments:{}}});
ok('mcp capacity tool',mcpCap.j.result.content[0].text.includes('L1'));
let mcpChat=await post('/mcp',{jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'nika_chat',arguments:{model:'groq/w4-1',prompt:'hi mcp',classification:'public'}}});
ok('mcp chat tool attribution',mcpChat.j.result.content[0].text.includes('OK')&&mcpChat.j.result.nika.provider==='groq');
let caps=await j('/nika/v1/capabilities');
ok('capabilities wave4 flags',caps.j.features.mcp===true&&caps.j.features.connect_flow===true&&caps.j.features.circuit_breaker===true);

// 5. i18n/a11y/update stub in served UI + API
let ui=await (await fetch(B+'/legacy')).text();let b44=await (await fetch(B+'/')).text();ok('base44 ui live wiring, real ids seeded, no Sample->Live relabel',b44.includes('rt-agent-check')&&b44.includes('groq/w4-1')&&!b44.includes('Live data'));
ok('ui i18n 10 languages',ui.includes("yo:{")&&ui.includes("ar:{")&&ui.includes('setLang'));
ok('ui connect cards',ui.includes('Get free key')&&ui.includes('connectPreset'));
ok('ui accessibility',ui.includes('Skip to content')&&ui.includes('aria-label')&&ui.includes(':focus-visible'));
let upd=await j('/api/update/check');
ok('update check friendly not_set',upd.j.status==='not_set'&&upd.j.message.includes('Settings & System')&&!upd.j.message.includes('NIKA_UPDATE_URL'));

srv.kill();mock.close();console.log(`\nWave4: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
