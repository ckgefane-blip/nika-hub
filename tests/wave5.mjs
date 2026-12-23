import './console-auth.mjs';
import http from 'http';import fs from 'fs';import {spawn} from 'child_process';import {createRequire} from 'module';
const W5=createRequire(import.meta.url)('../src/wave5.js');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n)};
// unit: redaction + scoring + rate limit
ok('redact bearer+sk+nika+json',!W5.redact('Bearer abcdefgh1234 sk-abcdefgh1234 nika_abcdefgh1234 {"api_key":"hunter2secret"}').match(/abcdefgh|hunter2/));
ok('score expect hit',W5.scoreAnswer({prompt:'x',expect:['42']},'The answer is 42').score===100);
ok('score expect miss partial',W5.scoreAnswer({prompt:'x',expect:['42']},'hello').score<50);
ok('score empty zero',W5.scoreAnswer('x','').score===0);
ok('score forbid',W5.scoreAnswer({prompt:'x',forbid:['sorry']},'sorry no').score<100);
ok('classification floor raises',W5.raiseClassification('public','restricted')==='restricted'&&W5.raiseClassification('restricted','public')==='restricted');
let rl;for(let i=0;i<4;i++)rl=W5.rateLimit('1.2.3.4',3);ok('rate limit unit blocks over limit',rl.ok===false&&rl.retry_after>0);
// mock upstream answers eval prompts correctly
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 if(req.url.endsWith('/models')){res.end(JSON.stringify({data:[{id:'w5-1'}]}));return}
 const q=b.messages?.[0]?.content||'';let ans='OK';
 if(q.includes('17+25'))ans='42';else if(q.includes('60 km'))ans='40 km/h';
 else if(q.includes('larger'))ans='0.99';else if(q.includes('add(a,b)'))ans='function add(a,b){return a+b}';
 else if(q.includes('Python'))ans='def';else if(q.includes('READY'))ans='READY';
 else if(q.includes('colours'))ans='red, green, blue';
 res.setHeader('Content-Type','application/json');
 res.end(JSON.stringify({choices:[{message:{content:ans}}],usage:{prompt_tokens:2,completion_tokens:2,total_tokens:4}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
fs.rmSync('/tmp/nika-test5',{recursive:true,force:true});
const env={...process.env,PORT:'18319',NIKA_DATA:'/tmp/nika-test5',
 NIKA_PRESET_BASE_URL_OVERRIDES:JSON.stringify({groq:`http://127.0.0.1:${mp}/v1`})};
const srv=spawn('node',['src/server.js'],{cwd:new URL('..',import.meta.url).pathname,env,stdio:'pipe'});
await new Promise(r=>setTimeout(r,900));
const B='http://127.0.0.1:18319';const token=fs.readFileSync('/tmp/nika-test5/jael-ai-token.txt','utf8');
const j=async(p,o={})=>{const r=await fetch(B+p,o);return{r,j:await r.json().catch(()=>({}))}};
const H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const post=(p,b,h=H)=>j(p,{method:'POST',headers:h,body:JSON.stringify(b||{})});
// security headers
let hz=await j('/healthz');
ok('security headers present',hz.r.headers.get('x-content-type-options')==='nosniff'&&
 (hz.r.headers.get('content-security-policy')||'').includes("frame-ancestors 'none'")&&
 hz.r.headers.get('x-frame-options')==='DENY');
let home=await fetch(B+'/');ok('dashboard CSP header',(home.headers.get('content-security-policy')||'').includes("default-src 'self'"));
// connect + add model
let good=await post('/api/connect/groq',{api_key:'good-key'});
let props=await j('/api/proposals');
await post('/api/proposals/'+props.j.proposals.find(x=>x.model_id==='groq/w5-1').id+'/add',{});
let chat=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
ok('chat works pre-budget',chat.r.status===200);
// quality: seeded suites + run + compare + reliability update
let q=await j('/api/quality');
ok('seeded eval suites',q.j.suites.length>=3&&q.j.suites.some(s=>s.name==='Reasoning basics'));
const suite=q.j.suites.find(s=>s.name==='Reasoning basics');
let run=await post('/api/quality/suites/'+suite.id+'/run',{});
ok('quality run scored high on correct mock',run.j.runs.length>=1&&run.j.runs[0].score>=90);
ok('quality detail checks recorded',JSON.stringify(run.j.runs[0].detail).includes('expect'));
let cmp=await j('/api/quality/compare');
ok('comparison table measured',cmp.j.comparison.some(c=>c.measured&&c.avg_score>=90&&c.runs>=1));
// agents: profile save, floor, allowed classes, token budget
let prof=await post('/api/agents/jael-ai/profile',{role:'jael-main',classification_floor:'restricted'});
ok('agent profile saved',prof.j.profile.role==='jael-main'&&prof.j.profile.classification_floor==='restricted');
let floored=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
ok('classification floor blocks free model (local-only)',floored.r.status===403);
await post('/api/agents/jael-ai/profile',{role:'jael-main',classification_floor:null,allowed_classes:['local']});
let classBlocked=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
ok('allowed_classes enforced',classBlocked.r.status===403);
await post('/api/agents/jael-ai/profile',{role:'jael-main',allowed_classes:[],token_budget:1});
let budgetBlocked=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
ok('per-client token budget enforced 429',budgetBlocked.r.status===429&&budgetBlocked.j.error.code==='client_token_budget_exceeded');
await post('/api/agents/jael-ai/profile',{role:'jael-main',token_budget:0});
let after=await post('/v1/chat/completions',{model:'auto:free-first',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
ok('budget raise restores access',after.r.status===200);
let profiles=await j('/api/agents/profiles');
ok('agent profiles list with usage',profiles.j.clients.find(c=>c.id==='jael-ai').usage.tokens>0);
// audit completeness + redaction scan
let audit=await j('/api/audit');
ok('audit logs console mutations',audit.j.audit.some(a=>a.action.startsWith('console.'))&&audit.j.audit.some(a=>a.action==='agent.profile'));
ok('audit has no provider key',!JSON.stringify(audit.j).includes('good-key'));
let scan=await j('/api/security/scan');
ok('secret scan clean',scan.j.clean===true&&scan.j.audit_rows>0);
// console rate limit (set low, hammer, restore)
await post('/api/settings',{console_rate_limit:3});
let limited=false;for(let i=0;i<8;i++){const r=await fetch(B+'/api/overview');if(r.status===429)limited=true;}
ok('console rate limit 429',limited);
await post('/api/settings',{console_rate_limit:600}).catch(()=>{});
// catalog counts (wave5 target checked in gate pack too)
let cat=await j('/api/catalog');
const verified=cat.j.presets.filter(p=>p.verified).length;
ok('catalog 93 presets',cat.j.presets.length===93);
console.log('catalog verified:',verified,'/93');
ok('catalog verified majority >=80/93',verified>=80);
ok('remaining setup-needed have dated reasons',cat.j.presets.filter(p=>!p.verified).every(p=>/2026-12-19/.test(p.setup_reason||'')));
ok('wave5 evidence recorded',cat.j.presets.filter(p=>p.evidence_url).length>=60);
srv.kill();mock.close();
console.log(`\nWave5: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
