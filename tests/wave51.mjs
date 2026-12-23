import fs from 'node:fs';import http from 'node:http';import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
// Unit: red health decays to unknown after TTL (no permanent exclusion).
const {openDb}=require('../src/db.js');const H=require('../src/hero.js');
const udb=openDb(':memory:');
H.setModelHealth(udb,{id:'p/m',provider_id:'p',display_name:'M'},{status:'red',reason:'x'});
ok('fresh red stays red',H.healthStatus(udb,'p/m')==='red');
ok('stale red decays to unknown',H.healthStatus(udb,'p/m',Date.now()+31*60*1000)==='unknown');
ok('unknown health is routable status',H.healthStatus(udb,'p/never')==='unknown');
udb.close();
// UI: Settings Reset app to default is wired (typed confirm -> POST -> reload, Cancel clears).
const _htmlSrc=fs.readFileSync('public/index.html','utf8');
ok('settings reset-to-default UI wired',_htmlSrc.includes('Reset app to default')&&_htmlSrc.includes("api('/api/reset-to-default'")&&_htmlSrc.includes("confirm:'RESET TO DEFAULT'")&&_htmlSrc.includes('location.reload()')&&_htmlSrc.includes('resetAppCancel'));
ok('version rc37',JSON.parse(fs.readFileSync('package.json','utf8')).version==='1.0.0-rc.37'&&_htmlSrc.includes('NIKA HUB v1.0.0-rc.37'));
// Mock upstream: Google-shaped model list; bad-1 = generic payload 400.
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 res.setHeader('Content-Type','application/json');
 if(req.url.endsWith('/models')){res.end(JSON.stringify({data:[{id:'models/good-1'}]}));return}
 if(b.model==='bad-1'){res.statusCode=400;
  res.end(JSON.stringify({error:{code:400,message:'Request contains an invalid argument: max_tokens is too large',status:'INVALID_ARGUMENT'}}));return}
 res.end(JSON.stringify({choices:[{message:{content:'Hello from '+b.model}}],usage:{prompt_tokens:3,completion_tokens:3,total_tokens:6}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
const data='/tmp/nika-wave51';fs.rmSync(data,{recursive:true,force:true});
const child=spawn(process.execPath,['-e',`
process.env.NIKA_DATA=${JSON.stringify(data)};
const fs=require('fs');fs.mkdirSync(process.env.NIKA_DATA,{recursive:true});
const {openDb}=require(${JSON.stringify(process.cwd()+'/src/db.js')});
const db=openDb(process.env.NIKA_DATA+'/nika.db');const now=new Date().toISOString();
db.prepare("INSERT INTO providers VALUES('mockp','Mock','http://127.0.0.1:${mp}/v1','test',1,1,?)").run(now);
const ins=db.prepare("INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,quality,speed,reliability,price_in,price_out,source,modality,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
ins.run('mockp/good-1','mockp','good-1','Good','free','{"modality":"chat"}',1,1,50,50,50,0,0,'test','chat',now);
ins.run('mockp/paid-1','mockp','paid-1','Paid','paid','{"modality":"chat"}',1,1,99,99,99,5,5,'test','chat',now);
db.close();
const s=require(${JSON.stringify(process.cwd()+'/src/server.js')});
const HH=require(${JSON.stringify(process.cwd()+'/src/hero.js')});
const C=require(${JSON.stringify(process.cwd()+'/src/core.js')});
s.start(0).then(async info=>{
 const B=info.url,token=fs.readFileSync(process.env.NIKA_DATA+'/jael-ai-token.txt','utf8');
 const _html=await (await fetch(B+'/')).text();const _tok=(_html.match(/name="nika-console-token" content="([^"]+)"/)||[])[1];
 const _raw=globalThis.fetch.bind(globalThis);
 globalThis.fetch=(u,o={})=>{if(String(u).includes('/api/'))o={...o,headers:{...(o.headers||{}),'X-NIKA-Console-Token':_tok}};return _raw(u,o)};
 const H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const chat=async(b,h=H)=>{const r=await fetch(B+'/v1/chat/completions',{method:'POST',headers:h,body:JSON.stringify(b)});return{st:r.status,d:await r.json()}};
 const pub={model:'auto:free-first',messages:[{role:'user',content:'hi there'}],nika:{classification:'public'}};
 let a=await chat(pub);console.log('FIRST',a.st,a.d.nika?.hub_model);
 // Death-spiral state: red + cooldown + open circuit + zero quota, all at once.
 HH.setModelHealth(s.db,{id:'mockp/good-1',provider_id:'mockp',display_name:'Good'},{status:'red',reason:'simulated'});
 HH.demoteModel(s.db,'mockp/good-1','simulated cooldown');
 s.db.prepare("INSERT OR REPLACE INTO settings VALUES('circuit_state',?)").run(JSON.stringify({mockp:{failures:9,state:'open',opened_until:Date.now()+3600e3}}));
 s.db.prepare("INSERT INTO capacity_pools(id,provider_id,model_id,capacity_class,quota_tokens,source,confidence) VALUES('pool1','mockp','mockp/good-1','free',0,'test','owner-stated')").run();
 a=await chat({...pub,messages:[{role:'user',content:'hi again different'}]});
 console.log('LAST_RESORT',a.st,a.d.nika?.hub_model,a.d.error?.code||'-');
 // Clear soft state; probe must normalize Google 'models/' ids -> green.
 s.db.prepare("DELETE FROM settings WHERE k IN ('model_cooldowns','circuit_state')").run();
 s.db.prepare("DELETE FROM capacity_pools").run();
 let hc=await (await fetch(B+'/api/models/health/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json();
 console.log('PROBE',hc.models.map(m=>m.model_id+'='+m.status).join('|'));
 // Absence from listing once = yellow, still routable (not instant red).
 ins2=s.db.prepare("INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,quality,source,modality,created_at) VALUES('mockp/absent-1','mockp','absent-1','Absent','free','{}',1,1,10,'test','chat',?)");
 ins2.run(new Date().toISOString());
 hc=await (await fetch(B+'/api/models/health/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json();
 console.log('ABSENT',hc.models.find(m=>m.model_id==='mockp/absent-1')?.status);
 s.db.prepare("DELETE FROM models WHERE id='mockp/absent-1'").run();
 // Generic INVALID_ARGUMENT: failover, but no 6h demote / red for the model.
 s.db.prepare("INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,quality,speed,reliability,source,modality,created_at) VALUES('mockp/bad-1','mockp','bad-1','Bad','free','{}',1,1,99,99,99,'test','chat',?)").run(new Date().toISOString());
 HH.setModelHealth(s.db,{id:'mockp/bad-1',provider_id:'mockp',display_name:'Bad'},{status:'green',reason:'live'});
 a=await chat({...pub,messages:[{role:'user',content:'payload test'}]});
 console.log('GENERIC400',a.st,a.d.nika?.hub_model,a.d.nika?.attempts,
  'cooldown='+!!HH.modelCooldownUntil(s.db,'mockp/bad-1'),
  'health='+HH.healthOf(s.db,'mockp/bad-1').status);
 s.db.prepare("DELETE FROM models WHERE id='mockp/bad-1'").run();
 // External client: PII/secrets in the SYSTEM prompt raise local-only too
 // (fail-closed, same as user-turn PII), with clear reasons.
 s.db.prepare("INSERT INTO clients(id,name,kind,enabled,profile,created_at) VALUES('claude-desktop','Claude Desktop','external',1,'auto:free-first',?)").run(new Date().toISOString());
 s.db.prepare("INSERT INTO client_tokens(id,client_id,token_hash,scopes,revoked,created_at) VALUES('t1','claude-desktop',?,'inference,models',0,?)").run(C.hash('ext-token'),new Date().toISOString());
 const EH={Authorization:'Bearer ext-token','Content-Type':'application/json'};
 let r=await fetch(B+'/v1/messages',{method:'POST',headers:EH,body:JSON.stringify({model:'auto:free-first',max_tokens:64,
  system:'You are Claude. Examples: admin@example.com, password: hunter2, api_key=sk-example1234567890',
  messages:[{role:'user',content:'say hi'}]})});
 let d=await r.json();console.log('EXT_SYSTEM',r.status,d.nika?.hub_model||d.error?.code,JSON.stringify(d.error?.eligibility?.excluded||{}));
 r=await fetch(B+'/v1/messages',{method:'POST',headers:EH,body:JSON.stringify({model:'auto:free-first',max_tokens:64,
  messages:[{role:'user',content:'email me at real.person@example.com about it'}]})});
 d=await r.json();console.log('EXT_USER_PII',r.status,d.error?.code,JSON.stringify(d.error?.eligibility?.excluded||{}));
 // Paid hard exclusion carries reasons.
 a=await chat({model:'mockp/paid-1',messages:[{role:'user',content:'hi'}],nika:{classification:'public'}});
 console.log('PAID',a.st,a.d.nika?.hub_model,a.d.nika?.cost_usd);
 // Pool reset clock passed: zero balance replenishes to unknown.
 s.db.prepare("INSERT INTO capacity_pools(id,provider_id,model_id,capacity_class,quota_tokens,reset_at,source,confidence) VALUES('pool2','mockp','mockp/good-1','free',0,'2020-01-01T00:00:00Z','test','owner-stated')").run();
 a=await chat({...pub,messages:[{role:'user',content:'after reset clock'}]});
 const pool=s.db.prepare("SELECT quota_tokens,reset_at FROM capacity_pools WHERE id='pool2'").get();
 console.log('QUOTA_RESET',a.st,pool.quota_tokens,pool.reset_at);
 // Reset to default.
 const post=async(u,b)=>{const r=await fetch(B+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});return{st:r.status,d:await r.json()}};
 let bad=await post('/api/reset-to-default',{confirm:'yes'});
 console.log('RESET_BAD',bad.st,bad.d.error.code);
 s.db.prepare("INSERT OR REPLACE INTO settings VALUES('paid_ceiling_usd','99')").run();
 let rs=await post('/api/reset-to-default',{confirm:'RESET TO DEFAULT'});
 console.log('RESET',rs.st,JSON.stringify(rs.d.removed),JSON.stringify(rs.d.restored));
 const ov=await (await fetch(B+'/api/overview')).json();
 console.log('AFTER_RESET',ov.models,ov.provider_keys,ov.paid_ceiling_usd,ov.clients);
 const oldTok=await fetch(B+'/v1/models',{headers:{Authorization:'Bearer '+token}});
 const newToken=fs.readFileSync(process.env.NIKA_DATA+'/jael-ai-token.txt','utf8');
 const newTok=await fetch(B+'/v1/models',{headers:{Authorization:'Bearer '+newToken}});
 console.log('TOKENS',oldTok.status,newTok.status,newToken!==token);
 a=await chat(pub,{Authorization:'Bearer '+newToken,'Content-Type':'application/json'});
 console.log('EMPTY_CHAT',a.st,a.d.error?.code,a.d.error?.eligibility?.approved);
 process.exit(0)}).catch(e=>{console.log('ERR',e.stack);process.exit(1)})`],{stdio:['ignore','pipe','pipe']});
let out='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
const code=await new Promise(r=>child.on('close',r));console.log(out.trim());mock.close();
ok('server ran',code===0);
ok('first answer via free model',out.includes('FIRST 200 mockp/good-1'));
ok('red+cooldown+circuit+zero-quota still answers (last resort, no 403)',out.includes('LAST_RESORT 200 mockp/good-1'));
ok('probe normalizes models/ ids to green',out.includes('mockp/good-1=green'));
ok('probe absence once = yellow not red',out.includes('ABSENT yellow'));
ok('generic INVALID_ARGUMENT fails over without demote/red',/GENERIC400 200 mockp\/good-1 2 cooldown=false health=yellow/.test(out));
ok('system-prompt PII raises local-only fail-closed with reasons',/EXT_SYSTEM 403 local_only_unavailable/.test(out)&&out.includes('"local_only":'));
ok('user-turn PII still local-only fail-closed with reasons',/EXT_USER_PII 403 local_only_unavailable/.test(out)&&out.includes('"local_only":'));
ok('paid over $0 ceiling never served, maps free',out.includes('PAID 200 mockp/good-1 0'));
ok('pool reset clock replenishes zero balance',out.includes('QUOTA_RESET 200 null null'));
ok('reset-to-default requires typed confirm',out.includes('RESET_BAD 400 confirm_required'));
ok('reset removes models/keys/clients, restores originals',/RESET 200/.test(out)&&out.includes('"catalog_presets":93')&&out.includes('"clients":1')&&out.includes('"models":0'));
ok('after reset: no models/keys, ceiling back to $0, one client',out.includes('AFTER_RESET 0 0 0 1'));
ok('old JAEL token dead, fresh token works',out.includes('TOKENS 401 200 true'));
ok('empty hub 403 carries eligibility approved=0',out.includes('EMPTY_CHAT 403 no_eligible_model 0'));
console.log(`wave51: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
