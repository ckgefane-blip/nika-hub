import fs from 'node:fs';import http from 'node:http';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
ok('version rc29',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
// Mock upstream: bad400 model rejects like Google Interactions-only, good answers.
let badHits=0;
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 res.setHeader('Content-Type','application/json');
 if(req.url.endsWith('/models')){res.end(JSON.stringify({data:[{id:'good-1'},{id:'bad400-1'}]}));return}
 if(b.model==='bad400-1'){badHits++;res.statusCode=400;
  res.end(JSON.stringify({error:{code:400,message:'This model only supports Interactions API.',status:'INVALID_ARGUMENT'}}));return}
 res.end(JSON.stringify({choices:[{message:{content:'Hello from '+b.model}}],usage:{prompt_tokens:3,completion_tokens:3,total_tokens:6}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
const data='/tmp/nika-rc29-wave33';fs.rmSync(data,{recursive:true,force:true});
const child=spawn(process.execPath,['-e',`
process.env.NIKA_DATA=${JSON.stringify(data)};
const fs=require('fs');fs.mkdirSync(process.env.NIKA_DATA,{recursive:true});
const {openDb}=require(${JSON.stringify(process.cwd()+'/src/db.js')});
const db=openDb(process.env.NIKA_DATA+'/nika.db');
db.prepare("INSERT INTO providers VALUES('mockp','Mock','http://127.0.0.1:${mp}/v1','test',1,1,?)").run(new Date().toISOString());
// bad400 ranked first (quality 99), good second, interactions-only excluded entirely
const ins=db.prepare("INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,quality,speed,reliability,source,modality,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
ins.run('mockp/bad400-1','mockp','bad400-1','Bad400','free','{"modality":"chat"}',1,1,99,99,99,'test','chat',new Date().toISOString());
ins.run('mockp/good-1','mockp','good-1','Good','free','{"modality":"chat"}',1,1,50,50,50,'test','chat',new Date().toISOString());
ins.run('mockp/deep-research-1','mockp','deep-research-1','Deep Research','free','{"modality":"chat"}',1,1,100,100,100,'test','chat',new Date().toISOString());
ins.run('mockp/embed-1','mockp','text-embedding-1','Embed','free','{"modality":"embeddings"}',1,1,100,100,100,'test','embeddings',new Date().toISOString());
db.close();
const s=require(${JSON.stringify(process.cwd()+'/src/server.js')});
s.start(0).then(async info=>{
 const B=info.url,token=fs.readFileSync(process.env.NIKA_DATA+'/jael-ai-token.txt','utf8');
 const _html=await (await fetch(B+'/')).text();const _tok=(_html.match(/name="nika-console-token" content="([^"]+)"/)||[])[1];const _rawFetch=globalThis.fetch.bind(globalThis);globalThis.fetch=(u,o={})=>{if(String(u).includes('/api/'))o={...o,headers:{...(o.headers||{}),'X-NIKA-Console-Token':_tok}};return _rawFetch(u,o)};
  const H={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const chat=async txt=>{const r=await fetch(B+'/v1/chat/completions',{method:'POST',headers:H,
  body:JSON.stringify({model:'auto:free-first',messages:[{role:'user',content:txt}],nika:{classification:'public'}})});
  return{st:r.status,d:await r.json()}};
 const a=await chat('hello one');
 console.log('FIRST',a.st,a.d.nika?.hub_model,a.d.nika?.fallback,a.d.nika?.attempts,
  JSON.stringify(a.d.nika?.attempt_trail||[]));
 const b=await chat('hello two different');
 console.log('SECOND',b.st,b.d.nika?.hub_model,b.d.nika?.attempts);
 const q=await (await fetch(B+'/api/routing/queue')).json();
 console.log('QUEUE',q.entries.map(e=>e.model_id+':'+e.status+':'+e.health_status).join('|'));
 const hc=await (await fetch(B+'/api/models/health/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json();
 console.log('HEALTH',JSON.stringify(hc.summary),hc.models.map(m=>m.model_id+'='+m.status).join('|'));
 const HH=require(${JSON.stringify(process.cwd()+'/src/hero.js')});
 HH.setModelHealth(s.db,{id:'mockp/good-1',provider_id:'mockp',display_name:'Good'},{status:'red',reason:'simulated outage'});
 const hc2=await (await fetch(B+'/api/models/health/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json();
 console.log('NOTES',hc2.notifications.length,hc2.notifications[0]?.kind,hc2.notifications[0]?.model_id);
 console.log('TRANS',JSON.stringify(hc2.transitions));
 const c3=await chat('hello three different again');
 const h3=await (await fetch(B+'/api/models/health')).json();
 console.log('INFER',c3.st,c3.d.nika?.hub_model,h3.models.find(m=>m.model_id==='mockp/good-1')?.status,h3.models.find(m=>m.model_id==='mockp/good-1')?.proof);
 console.log('NOTES2',h3.notifications.length,h3.notifications[0]?.kind,h3.notifications[0]?.model_id);
 const cur=await (await fetch(B+'/api/models/curated')).json();
 console.log('CURATED',cur.total,cur.working,cur.dead_or_incompatible,cur.curated.map(x=>x.model_id+':'+x.score+':'+x.roles.join('/')).join('|'));
 await fetch(B+'/api/models/override',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model_id:'mockp/bad400-1',override:'include'})});
 await fetch(B+'/api/models/override',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model_id:'mockp/good-1',override:'exclude'})});
 const cur2=await (await fetch(B+'/api/models/curated')).json();
 console.log('OVERRIDE',cur2.curated.map(x=>x.model_id).join('|'),JSON.stringify(cur2.overrides));
 process.exit(0)}).catch(e=>{console.log('ERR',e.stack);process.exit(1)})`],{stdio:['ignore','pipe','pipe']});
let out='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
const code=await new Promise(r=>child.on('close',r));console.log(out.trim());mock.close();
ok('server ran',code===0);
ok('bad400 failover to good, fallback+trail',/FIRST 200 mockp\/good-1 true 2/.test(out)&&out.includes('model_incompatible'));
ok('interactions/deep-research never attempted',!out.includes('"model_id":"mockp/deep-research-1","provider":"mockp","status":400'));
ok('demoted: second request 1 attempt, bad not retried',/SECOND 200 mockp\/good-1 1/.test(out)&&badHits===1);
ok('queue shows bad blocked/cooldown, good active',/mockp\/good-1:active:green/.test(out)&&/mockp\/bad400-1:(cooldown|blocked):red/.test(out)&&/mockp\/deep-research-1:blocked/.test(out));
ok('health probe green/red summary (absence=yellow, not instant red)',/HEALTH \{"green":1,"yellow":1,"red":2/.test(out)&&out.includes('mockp/good-1=green')&&out.includes('mockp/bad400-1=red')&&out.includes('mockp/embed-1=yellow'));
ok('listing probe red->yellow only, no live notification',out.includes('NOTES 0')&&out.includes('"from":"red","to":"yellow"')&&!out.includes('"from":"red","to":"green"'));
ok('inference proof yellow->green + live notification',out.includes('INFER 200 mockp/good-1 green inference')&&out.includes('NOTES2 1 model_live mockp/good-1'));
ok('curated only best working, dead hidden',/CURATED 4 1 3 mockp\/good-1:/.test(out));
const html2=html;ok('override include dead, exclude good',out.includes('OVERRIDE mockp/bad400-1'));
ok('curated UI default+toggle+explain',html2.includes('Curated best working')&&html2.includes('Show all')&&html2.includes('Score ')&&html2.includes('Relevance')&&html2.includes('healthBadge')&&html2.includes('modelOverride'));
ok('health UI legend+glow+popup',html2.includes('health-legend')&&html2.includes('box-shadow:0 0 8px')&&html2.includes('New live model recommended')&&html2.includes('Check health now'));
console.log(`wave33: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
