import './console-auth.mjs';
import http from 'node:http'; import fs from 'node:fs';
import { spawn } from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
// v0 16-page shell assertions
const html=fs.readFileSync('public/index.html','utf8');
ok('sidebar shell',html.includes('class="shell"')&&html.includes('class="sidebar"'));
ok('16 pages in PAGES',(()=>{const m=html.match(/const PAGES=(\[.*?\]);/s);const P=eval(m[1]);
 return P.flatMap(g=>g[1]).length===16&&P.map(g=>g[0]).join(',')==='COMMAND,CAPACITY,ROUTING,CLIENTS,TRUST & SYSTEM'})());
ok('topbar always-visible actions',html.includes('>+ Add model</button>')&&html.includes('>Connect provider</button>')&&html.includes('>Playground</button>')&&html.includes('Ctrl K'));
ok('Discovery+Capacity pages wired',html.includes('renderDiscovery')&&html.includes('renderCapacity')&&html.includes("/api/capacity"));
ok('no enterprise fiction in shell',!/PROD-US|VPC|tenant/i.test(html.split('const PAGES')[0].split('<body>')[1]||''));
ok('light default retained',html.includes("LIGHT is default on fresh AND upgrade"));

// Failover chain: free 429 -> free drop/timeout-class -> limited-time OK;
// then limited quota-exhausted -> paid within ceiling; $0 ceiling blocks paid.
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 res.setHeader('Content-Type','application/json');
 if(req.url.endsWith('/models')){res.end(JSON.stringify({data:[{id:'x'}]}));return}
 if(b.model==='free-429'){res.statusCode=429;res.end(JSON.stringify({error:{message:'rate limited'}}));return}
 if(b.model==='free-drop'){req.socket.destroy();return}
 if(b.model==='limited-quota'){res.statusCode=402;res.end(JSON.stringify({error:{message:'insufficient quota balance'}}));return}
 res.end(JSON.stringify({choices:[{message:{content:'OK from '+b.model}}],
  usage:{prompt_tokens:3,completion_tokens:3,total_tokens:6}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const mp=mock.address().port;
fs.rmSync('/tmp/nika-test21',{recursive:true,force:true});
fs.rmSync('/tmp/nika-test21-home',{recursive:true,force:true});
const cwd=new URL('..',import.meta.url).pathname;
const srv=spawn('node',['src/server.js'],{cwd,env:{...process.env,PORT:'18349',NIKA_DATA:'/tmp/nika-test21',HOME:'/tmp/nika-test21-home'},stdio:'pipe'});
await new Promise(r=>setTimeout(r,900));
const B='http://127.0.0.1:18349';
const token=fs.readFileSync('/tmp/nika-test21/jael-ai-token.txt','utf8').trim();
const j=async(p,o={})=>{const r=await fetch(B+p,o);return{r,j:await r.json().catch(()=>({}))}};
const post=(p,b,h={})=>j(p,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(b||{})});
const chat=(model,text)=>post('/v1/chat/completions',{model,messages:[{role:'user',content:text}],nika:{classification:'public'}},{Authorization:'Bearer '+token});
const defs=[['f429','free-429','free'],['fdrop','free-drop','free'],
 ['lgood','limited-good','limited_time_paid'],['lquota','limited-quota','limited_time_paid'],
 ['pgood','paid-good','paid']];
for(const [name,up,cls] of defs){
 await post('/api/providers',{id:'prov-'+name,name,base_url:`http://127.0.0.1:${mp}/v1`});
 await post('/api/models',{id:name+'/m',provider_id:'prov-'+name,upstream_id:up,display_name:name,capacity_class:cls,capabilities:{tools:true},quota_tokens:100000,...(cls==='paid'?{price_in:1,price_out:1}:{})});
}
// chain guarantees walk-around order
await post('/api/chains',{name:'walk',model_ids:['f429/m','fdrop/m','lgood/m','pgood/m']});
let r=await chat('auto:walk','hello walk around');
ok('429+drop walked around, request not dropped',r.r.status===200&&/limited-good/.test(JSON.stringify(r.j)));
ok('attribution fallback true, limited-time served',r.j.nika?.fallback===true&&r.j.nika?.hub_model==='lgood/m');
ok('attempts recorded >=3',(+r.j.nika?.attempts||0)>=3);
let q=(await j('/api/routing/queue')).j;
ok('live queue visible with entries+switches',Array.isArray(q.entries)&&q.entries.length>0&&Array.isArray(q.switches));
ok('switch log records failover',q.switches.length>0);
// limited quota exhausted -> paid within ceiling
await post('/api/settings',{paid_ceiling_usd:5});
await post('/api/chains',{name:'walk2',model_ids:['lquota/m','pgood/m']});
r=await chat('auto:walk2','quota then paid');
ok('quota-exhausted -> paid within ceiling',r.r.status===200&&r.j.nika?.hub_model==='pgood/m'&&r.j.nika?.fallback===true);
// $0 ceiling: paid never drawn
await post('/api/settings',{paid_ceiling_usd:0});
r=await chat('auto:walk2','zero ceiling check');
ok('$0 ceiling blocks paid (no silent spend)',r.r.status!==200||r.j.nika?.hub_model!=='pgood/m');
// free-first draw order (auto:free-first, equal stats -> class order)
r=await chat('auto:free-first','free first please');
ok('free-first still delivers via walk-around',r.r.status===200);
const cap=(await j('/api/capacity')).j;
ok('capacity endpoint ledger+pools',Array.isArray(cap.ledger?.lines)&&cap.pools.length>=5);
srv.kill();mock.close();
console.log(`wave21: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
