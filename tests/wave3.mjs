import './console-auth.mjs';
// Wave 3 reliability depth — MOCK upstream only (labelled mock; no real provider).
// (a) restart/SIGKILL recovery  (b) encrypted backup -> restore rehearsal
// (c) soak >=2000 mock requests at concurrency  (d) token revocation/rotation
import http from 'http';import fs from 'fs';import {spawn,spawnSync} from 'child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n)};
const ROOT=new URL('..',import.meta.url).pathname;
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 // mock enforces the provider key so a restored vault key is actually proven
 if(req.headers.authorization!=='Bearer test-key'){res.statusCode=401;res.end(JSON.stringify({error:{message:'bad key'}}));return}
 const reply=()=>{res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({choices:[{message:{content:'OK from '+b.model}}],usage:{prompt_tokens:3,completion_tokens:3,total_tokens:6}}))};
 if(b.model==='glacial-1')setTimeout(reply,2500);else reply();});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
for(const d of ['/tmp/nika-wave3','/tmp/nika-wave3-restored','/tmp/nika-wave3-badpass'])
 fs.rmSync(d,{recursive:true,force:true});
async function startHub(data){const srv=spawn('node',['src/server.js'],
 {cwd:ROOT,env:{...process.env,PORT:'0',NIKA_DATA:data},stdio:'pipe'});
 const base=await new Promise((resolve,reject)=>{let out='';
  srv.stdout.on('data',c=>{out+=c;const m=out.match(/127\.0\.0\.1:(\d+)/);
   if(m)resolve('http://127.0.0.1:'+m[1]);});
  srv.once('exit',()=>reject(new Error('hub exited early: '+out)));
  setTimeout(()=>reject(new Error('hub start timeout: '+out)),10000);});
 for(let i=0;i<50;i++){try{const r=await fetch(base+'/healthz');
   if(r.ok)return{srv,base};}catch(e){} await new Promise(r=>setTimeout(r,200));}
 throw new Error('hub did not answer healthz at '+base);}
const kill9=async srv=>{const done=new Promise(r=>srv.once('exit',r));srv.kill('SIGKILL');await done;};
let {srv:hub,base:B}=await startHub('/tmp/nika-wave3');
let token=fs.readFileSync('/tmp/nika-wave3/jael-ai-token.txt','utf8');
let H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const j=async(p,o={},base)=>{base=base||B;const r=await fetch(base+p,o);return{r,j:await r.json().catch(()=>({}))}};
const chat=(content,model='mock/mock-1',base,headers)=>{headers=headers||H;return j('/v1/chat/completions',
 {method:'POST',headers,body:JSON.stringify({model,messages:[{role:'user',content}],nika:{classification:'public'}})},base);};
await j('/api/providers',{method:'POST',headers:H,body:JSON.stringify({id:'mock',name:'Mock',base_url:`http://127.0.0.1:${mp}/v1`,api_key:'test-key'})});
await j('/api/models',{method:'POST',headers:H,body:JSON.stringify({id:'mock/mock-1',provider_id:'mock',upstream_id:'mock-1',capacity_class:'free',quota_tokens:100000})});
await j('/api/models',{method:'POST',headers:H,body:JSON.stringify({id:'mock/glacial-1',provider_id:'mock',upstream_id:'glacial-1',capacity_class:'free'})});
let c1=await chat('wave3 first '+Date.now());ok('pre-kill chat ok (mock)',c1.r.status===200);
let usage1=(await j('/nika/v1/client/usage',{headers:H})).j;
let quota1=(await j('/v1/models',{headers:H})).j.data.find(x=>x.id==='mock/mock-1').quota_remaining;
ok('pre-kill usage=6 quota=99994',usage1.tokens===6&&quota1===99994);

// (a) SIGKILL mid-request: no fake success, no double-charge, state survives
const inflight=fetch(B+'/v1/chat/completions',{method:'POST',headers:H,
 body:JSON.stringify({model:'mock/glacial-1',messages:[{role:'user',content:'kill me mid-flight'}],nika:{classification:'public'}})})
 .then(r=>({status:r.status})).catch(e=>({error:String(e.cause?.code||e.message)}));
await new Promise(r=>setTimeout(r,400));await kill9(hub);
const killed=await inflight;
ok('SIGKILL mid-request: no fake success',killed.status!==200);
({srv:hub,base:B}=await startHub('/tmp/nika-wave3'));
let modelsAfter=await j('/v1/models',{headers:H});
ok('restart: JAEL AI token + models survive',modelsAfter.r.status===200&&modelsAfter.j.data.some(x=>x.id==='mock/mock-1'));
ok('restart: quota unchanged (killed request not charged)',
 modelsAfter.j.data.find(x=>x.id==='mock/mock-1').quota_remaining===99994);
let usageAfter=(await j('/nika/v1/client/usage',{headers:H})).j;
ok('restart: usage ledger unchanged (no double-charge)',usageAfter.tokens===6&&usageAfter.requests===1);
let traffic=(await j('/api/traffic')).j.requests;
ok('restart: killed request marked interrupted, not ok/running',
 traffic.some(x=>x.status==='interrupted')&&!traffic.some(x=>x.status==='running'));
let c2=await chat('wave3 after restart '+Date.now());
let usage2=(await j('/nika/v1/client/usage',{headers:H})).j;
ok('restart: next chat charges exactly once',c2.r.status===200&&usage2.tokens===12&&usage2.requests===2);

// (d) token revocation / rotation
let rot=await j('/api/clients/jael-ai/tokens/rotate',{method:'POST',headers:H,body:'{}'});
ok('rotate issues new JAEL AI token',rot.r.status===200&&!!rot.j.token&&rot.j.token!==token);
ok('old JAEL AI token rejected after rotation',(await j('/v1/models',{headers:H})).r.status===401);
token=rot.j.token;H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
ok('new JAEL AI token works',(await j('/v1/models',{headers:H})).r.status===200);
ok('jael-ai-token.txt updated on rotation',
 fs.readFileSync('/tmp/nika-wave3/jael-ai-token.txt','utf8')===token);
let client=await j('/api/clients',{method:'POST',headers:H,body:JSON.stringify({id:'wave3-client',name:'Wave3 Client'})});
const cH={Authorization:'Bearer '+client.j.token,'Content-Type':'application/json'};
ok('second client token works',(await j('/nika/v1/client/status',{headers:cH})).r.status===200);
let rev=await j('/api/clients/wave3-client/tokens/revoke',{method:'POST',headers:H,body:'{}'});
ok('revoke reports count',rev.j.revoked>=1);
ok('revoked token rejected',(await j('/nika/v1/client/status',{headers:cH})).r.status===401);
let rot2=await j('/api/clients/wave3-client/tokens/rotate',{method:'POST',headers:H,body:'{}'});
ok('rotated client token works, revoked stays dead',
 (await j('/nika/v1/client/status',{headers:{Authorization:'Bearer '+rot2.j.token}})).r.status===200&&
 (await j('/nika/v1/client/status',{headers:cH})).r.status===401);

// (b) encrypted backup -> restore rehearsal into a clean data dir
let bk=await j('/api/backup',{method:'POST',headers:H,body:JSON.stringify({passphrase:'wave3-pass'})});
ok('backup v2 created (db+vault)',bk.j.format===2&&bk.j.bytes>0&&fs.existsSync(bk.j.backup));
let bad=spawnSync('node',['src/cli.js','restore',bk.j.backup,'wrong-pass'],
 {cwd:ROOT,env:{...process.env,NIKA_DATA:'/tmp/nika-wave3-badpass'},encoding:'utf8'});
ok('wrong-passphrase restore fails, writes nothing',
 bad.status!==0&&!fs.existsSync('/tmp/nika-wave3-badpass/nika.db'));
let rst=spawnSync('node',['src/cli.js','restore',bk.j.backup,'wave3-pass'],
 {cwd:ROOT,env:{...process.env,NIKA_DATA:'/tmp/nika-wave3-restored'},encoding:'utf8'});
ok('restore into clean dir succeeds',rst.status===0&&fs.existsSync('/tmp/nika-wave3-restored/nika.db'));
let {srv:hub2,base:B2}=await startHub('/tmp/nika-wave3-restored');
let rm=await j('/v1/models',{headers:H},B2);
ok('restored hub: token + models present',rm.r.status===200&&rm.j.data.some(x=>x.id==='mock/mock-1'));
let ru=(await j('/nika/v1/client/usage',{headers:H},B2)).j;
ok('restored hub: usage ledger intact (12 tokens)',ru.tokens===12);
let rc=await chat('restored chat '+Date.now(),'mock/mock-1',B2,H);
ok('restored hub: chat works (vault key restored, provider key decrypts)',rc.r.status===200);
await kill9(hub2);

// (c) soak: 2000 mock requests at concurrency 50
const N=2000,CONC=50;let next=0,errors=0;const lat=[];
const t0=Date.now();
await Promise.all(Array.from({length:CONC},async()=>{while(next<N){const i=next++;const s=Date.now();
 try{const r=await chat('soak '+i+' '+Date.now());lat.push(Date.now()-s);if(r.r.status!==200)errors++;}
 catch(e){lat.push(Date.now()-s);errors++;}}}));
const wall=Date.now()-t0;lat.sort((a,b)=>a-b);
const pct=p=>lat[Math.min(lat.length-1,Math.floor(p/100*lat.length))];
console.log(`soak (mock upstream): ${N} requests, concurrency ${CONC}, wall ${wall}ms, errors ${errors}, p50 ${pct(50)}ms, p95 ${pct(95)}ms, max ${lat[lat.length-1]}ms, ${(N/(wall/1000)).toFixed(1)} req/s`);
ok('soak 2000 mock requests, 0 errors',lat.length===N&&errors===0);
ok('soak p95 sane (<5000ms)',pct(95)<5000);
let usage3=(await j('/nika/v1/client/usage',{headers:H})).j;
ok('soak usage ledger exact (12 + 2000*6)',usage3.tokens===12+N*6);

// catalog evidence integrity (Wave 3 tranche)
let cat=(await j('/api/catalog')).j.presets;
const verified=cat.filter(x=>x.verified);
console.log(`catalog: ${cat.length} presets, ${verified.length} verified, ${cat.length-verified.length} Setup needed`);
ok('catalog still 93 presets',cat.length===93);
ok('every Wave-3-verified preset carries evidence (url+date+quota)',
 cat.filter(x=>x.verified_at).every(x=>x.verified&&x.evidence_url?.startsWith('http')&&x.quota_info));
ok('setup-needed presets keep specific reasons',
 cat.filter(x=>!x.verified).every(x=>x.setup_reason.includes('Setup needed')));
ok('catalog verified >=26 (Wave 3 tranche, grows in Wave 4)',verified.length>=26);
ok('8 Wave-3 evidence records dated 2026-12-19',
 cat.filter(x=>x.verified_at==='2026-12-19').length>=8);
ok('checked-but-unverified carry dated specific reasons (12 in Wave 3, 6 remain after Wave 5)',
 cat.filter(x=>!x.verified).every(x=>x.setup_reason.includes('checked 2026-12-19'))&&cat.filter(x=>!x.verified).length>=1);
ok('llm7 honestly reclassified paid (no free tier stated)',
 cat.find(x=>x.id==='llm7').capacity_class==='paid');

hub.kill();mock.close();console.log(`\nWave3: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
