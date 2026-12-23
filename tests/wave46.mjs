import './console-auth.mjs';
import http from 'node:http';import fs from 'node:fs';import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
// ---- unit: pricing / classification of discovered models ----
const GW=require('../src/gateway.js');
ok('openrouter :free is free',GW.classifyDiscovered('openrouter','a/b:free',{pricing:{prompt:'0',completion:'0'}},'free').capacity_class==='free');
const pc=GW.classifyDiscovered('openrouter','a/b',{pricing:{prompt:'0.000002',completion:'0.000004'}},'free');
ok('openrouter priced is paid, per-1M converted',pc.capacity_class==='paid'&&pc.price_in===2&&pc.price_out===4);
ok('openrouter non-free no pricing is paid',GW.classifyDiscovered('openrouter','a/b',{},'free').capacity_class==='paid');
ok('per-1M pricing fields',GW.parsePricing({pricing:{input_per_1m:0.5,output_per_1m:1.5}}).price_in===0.5);
ok('cost calc',Math.abs(GW.costUsd({capacity_class:'paid',price_in:2,price_out:4},100,50)-0.0004)<1e-12);
ok('stored free row with price is effectively paid',GW.effectiveClass({provider_id:'openrouter',upstream_id:'a/b',capacity_class:'free',price_in:1})==='paid');
// ---- fake upstream ----
const seen={};let seq=0;
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 let b={};try{b=JSON.parse(d||'{}')}catch{}
 res.setHeader('Content-Type','application/json');
 if(req.url.endsWith('/models')){res.end(JSON.stringify({data:[
  {id:'acme/free-1:free',pricing:{prompt:'0',completion:'0'}},
  {id:'acme/paid-1',pricing:{prompt:'0.000002',completion:'0.000004'}},
  {id:'acme/noprice-1'}]}));return;}
 if(req.url.endsWith('/messages')){seen.anthropic={b,headers:req.headers};
  res.end(JSON.stringify({id:'msg_up',type:'message',role:'assistant',model:b.model,
   content:[{type:'tool_use',id:'toolu_1',name:'get_weather',input:{city:'Lagos'}}],
   stop_reason:'tool_use',usage:{input_tokens:11,output_tokens:7}}));return;}
 seen[b.model]={b,headers:req.headers};
 const reply=(content,usage,extra={})=>res.end(JSON.stringify({
  choices:[{message:{role:'assistant',content,...extra},finish_reason:extra.tool_calls?'tool_calls':'stop'}],
  usage:usage||{prompt_tokens:10,completion_tokens:5,total_tokens:15}}));
 if(b.model==='fail-401'){res.statusCode=401;return res.end(JSON.stringify({error:{message:'bad key'}}));}
 if(b.model==='fail-400'){res.statusCode=400;return res.end(JSON.stringify({error:{message:'bad request shape'}}));}
 if(b.model==='fail-404'){res.statusCode=404;return res.end(JSON.stringify({error:{message:'model not found'}}));}
 if(b.model==='fail-403'){res.statusCode=403;return res.end(JSON.stringify({error:{message:'forbidden'}}));}
 if(b.model==='multi-1'&&req.headers.authorization!=='Bearer good-key'){
  res.statusCode=401;return res.end(JSON.stringify({error:{message:'key rejected'}}));}
 if(b.model==='acme/paid-1')return reply('paid answer',{prompt_tokens:100,completion_tokens:50,total_tokens:150});
 if(b.tools?.length&&(b.tool_choice==='required'||typeof b.tool_choice==='object'))return reply(null,null,{tool_calls:[{id:'call_1',type:'function',function:{name:'get_weather',arguments:'{"city":"Lagos"}'}}]});
 if((b.messages||[]).some(m=>m.role==='tool'))return reply('tool result received');
 if(b.tools?.length&&b.tool_choice!=='none')return reply(null,null,{tool_calls:[
  {id:'call_1',type:'function',function:{name:'get_weather',arguments:'{"city":"Lagos"}'}}]});
 return reply('hello from '+b.model);});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
const data='/tmp/nika-wave46';fs.rmSync(data,{recursive:true,force:true});
const srv=spawn('node',['src/server.js'],{cwd:new URL('..',import.meta.url).pathname,
 env:{...process.env,PORT:'18446',NIKA_DATA:data,NIKA_WATCHERS:'0',
  NIKA_PRESET_BASE_URL_OVERRIDES:JSON.stringify({openrouter:`http://127.0.0.1:${mp}/v1`})},
 stdio:'pipe'});
const B='http://127.0.0.1:18446';
for(let i=0;i<60;i++){try{const r=await fetch(B+'/healthz');if(r.ok)break}catch{}await new Promise(r=>setTimeout(r,250));}
const j=async(p,o={})=>{const r=await fetch(B+p,o);return{r,j:await r.json().catch(()=>({}))}};
const post=(p,b,h={})=>j(p,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(b)});
const jael=fs.readFileSync(data+'/jael-ai-token.txt','utf8').trim();
const JH={Authorization:'Bearer '+jael};
// discovery: OpenRouter connect -> proposals classified by pricing
let conn=await post('/api/connect/openrouter',{api_key:'or-key'});
ok('connect openrouter discovers',conn.j.ok&&conn.j.models_found===3);
let props=(await j('/api/proposals')).j.proposals;
const prop=id=>props.find(x=>x.model_id===id);
ok('proposal :free = free $0',prop('openrouter/acme/free-1:free')?.capacity_class==='free');
ok('proposal priced = paid with prices',prop('openrouter/acme/paid-1')?.capacity_class==='paid'
 &&prop('openrouter/acme/paid-1')?.price_in===2&&prop('openrouter/acme/paid-1')?.price_out===4);
ok('proposal non-free no pricing = paid',prop('openrouter/acme/noprice-1')?.capacity_class==='paid');
for(const id of['openrouter/acme/free-1:free','openrouter/acme/paid-1','openrouter/acme/noprice-1'])
 await post('/api/proposals/'+prop(id).id+'/add',{});
let models=await j('/v1/models',{headers:JH});
ok('paid models grouped paid, not free',models.j.groups.paid.some(m=>m.id==='openrouter/acme/paid-1')
 &&models.j.groups.free.some(m=>m.id==='openrouter/acme/free-1:free'));
// mock provider + tool model + anthropic provider
await post('/api/providers',{id:'mock',name:'Mock',base_url:`http://127.0.0.1:${mp}/v1`,api_key:'k'});
await post('/api/models',{id:'mock/tool-1',provider_id:'mock',upstream_id:'tool-1',capacity_class:'free'});
await post('/api/providers',{id:'anthropic',name:'Anthropic',base_url:`http://127.0.0.1:${mp}/v1`,api_key:'ak'});
await post('/api/models',{id:'anthropic/claude-x',provider_id:'anthropic',upstream_id:'claude-x',capacity_class:'free'});
// external client
let ext=await post('/api/clients',{name:'Ext Agent'});
const EH={Authorization:'Bearer '+ext.j.token,'Content-Type':'application/json'};
const chat=(b,h=EH)=>post('/v1/chat/completions',b,h);
// classification: external default internal; explicit confidential + PII local-only; JAEL default confidential
let r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'hi '+(++seq)}]});
ok('external client default internal, external model serves',r.r.status===200&&r.j.nika.classification==='internal');
r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'hi'}],nika:{classification:'confidential'}});
ok('explicit confidential local-only (403, no local)',r.r.status===403&&r.j.error.code==='local_only_unavailable');
r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'mail me at a@b.com'}]});
ok('PII raises internal->confidential local-only',r.r.status===403);
r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'hi jael'}]},{...JH,'Content-Type':'application/json'});
ok('JAEL per-client default internal (user-decided)',r.r.status===200&&r.j.nika.classification==='internal');
// tool calling: Chat
const toolDef={type:'function',function:{name:'get_weather',description:'weather',parameters:{type:'object',properties:{city:{type:'string'}}}}};
r=await chat({model:'mock/tool-1',messages:[{role:'system',content:'You are helpful'},
 {role:'user',content:'weather?'}],tools:[toolDef],tool_choice:'required'});
ok('chat tool_calls + finish_reason',r.j.choices[0].finish_reason==='tool_calls'
 &&r.j.choices[0].message.tool_calls[0].function.name==='get_weather');
ok('chat upstream got system+tools+tool_choice',seen['tool-1'].b.messages[0].role==='system'
 &&seen['tool-1'].b.tools[0].function.name==='get_weather'&&seen['tool-1'].b.tool_choice==='required');
r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'weather?'},
 {role:'assistant',content:null,tool_calls:[{id:'call_1',type:'function',function:{name:'get_weather',arguments:'{"city":"Lagos"}'}}]},
 {role:'tool',tool_call_id:'call_1',content:'sunny'}],tools:[toolDef]});
ok('chat tool result roundtrip',r.j.choices[0].message.content==='tool result received'
 &&seen['tool-1'].b.messages.some(m=>m.role==='tool'&&m.tool_call_id==='call_1'));
let stream=await fetch(B+'/v1/chat/completions',{method:'POST',headers:EH,
 body:JSON.stringify({model:'mock/tool-1',stream:true,messages:[{role:'user',content:'weather stream'}],tools:[toolDef]})});
const st=await stream.text();
ok('chat stream tool_calls delta + finish',st.includes('tool_calls')&&st.includes('get_weather')&&st.includes('"finish_reason":"tool_calls"'));
// Responses
r=await post('/v1/responses',{model:'mock/tool-1',instructions:'Be brief',
 input:[{type:'function_call_output',call_id:'call_9',output:'sunny'},
  {role:'user',content:[{type:'input_text',text:'and tomorrow?'}]}],
 tools:[{type:'function',name:'get_weather',description:'w',parameters:{type:'object',properties:{}}}],
 tool_choice:{type:'function',name:'get_weather'}},EH);
ok('responses function_call output',r.j.output?.some(o=>o.type==='function_call'&&o.name==='get_weather'&&o.call_id));
ok('responses upstream got instructions+tool output+tools',
 seen['tool-1'].b.messages[0].content==='Be brief'
 &&seen['tool-1'].b.messages.some(m=>m.role==='tool')
 &&seen['tool-1'].b.tool_choice?.function?.name==='get_weather');
// Messages with x-api-key
r=await post('/v1/messages',{model:'mock/tool-1',system:'Sys prompt',max_tokens:100,
 messages:[{role:'user',content:[{type:'tool_result',tool_use_id:'toolu_9',content:'sunny'},
  {type:'text',text:'tomorrow?'}]}],
 tools:[{name:'get_weather',description:'w',input_schema:{type:'object',properties:{}}}],
 tool_choice:{type:'tool',name:'get_weather'}},
 {'x-api-key':ext.j.token,'Content-Type':'application/json','anthropic-version':'2023-06-01'});
ok('messages x-api-key auth + tool_use + stop_reason',r.r.status===200
 &&r.j.stop_reason==='tool_use'&&r.j.content.some(c=>c.type==='tool_use'&&c.input.city==='Lagos'));
ok('messages upstream got system+tool_result',seen['tool-1'].b.messages[0].content==='Sys prompt'
 &&seen['tool-1'].b.messages.some(m=>m.role==='tool'));
// Anthropic upstream translation
r=await chat({model:'anthropic/claude-x',messages:[{role:'system',content:'ASys'},
 {role:'user',content:'weather?'}],tools:[toolDef],tool_choice:'required'});
ok('anthropic upstream tool_use -> chat tool_calls',r.j.choices[0].message.tool_calls[0].function.name==='get_weather'
 &&r.j.choices[0].finish_reason==='tool_calls');
ok('anthropic upstream body system/tools/tool_choice/x-api-key',
 seen.anthropic.b.system==='ASys'&&seen.anthropic.b.tools[0].input_schema
 &&seen.anthropic.b.tool_choice.type==='any'&&seen.anthropic.headers['x-api-key']==='ak');
// admin auth + CSRF + scopes
r=await j('/api/overview',{headers:{'x-nika-no-console-auth':'1'}});
ok('admin no token 401',r.r.status===401);
r=await j('/api/overview',{headers:{'x-nika-no-console-auth':'1',Authorization:'Bearer '+ext.j.token}});
ok('admin inference token 403 scope',r.r.status===403&&r.j.error.code==='insufficient_scope');
const html=await (await fetch(B+'/legacy')).text();
const ctok=(html.match(/name="nika-console-token" content="([^"]+)"/)||[])[1];
ok('console token injected into UI',!!ctok&&!ctok.startsWith('__'));
r=await j('/api/overview',{headers:{'x-nika-no-console-auth':'1','x-nika-console-token':ctok,Origin:'http://evil.example'}});
ok('admin cross-origin CSRF blocked',r.r.status===403&&r.j.error.code==='csrf_blocked');
r=await j('/api/overview',{headers:{'x-nika-no-console-auth':'1','x-nika-console-token':ctok}});
ok('admin console token works',r.r.status===200);
const hostStatus=await new Promise(res=>{const q=http.request({host:'127.0.0.1',port:18446,path:'/api/overview',
 headers:{Host:'evil.example','x-nika-console-token':ctok}},resp=>{resp.resume();resp.on('end',()=>res(resp.statusCode));});
 q.on('error',()=>res(0));q.end();});
ok('admin bad Host blocked (rebinding)',hostStatus===403);
let admNoConfirm=await post('/api/access/tokens',{client_id:ext.j.id,scopes:['admin']});
ok('admin token without confirm_admin refused 409, nothing issued',admNoConfirm.r.status===409&&admNoConfirm.j.error?.code==='confirm_admin_required'&&!admNoConfirm.j.token);
let admTok=await post('/api/access/tokens',{client_id:ext.j.id,scopes:['admin'],confirm_admin:true});
r=await j('/api/overview',{headers:{'x-nika-no-console-auth':'1',Authorization:'Bearer '+admTok.j.token}});
ok('admin-scoped token works',r.r.status===200);
let modTok=await post('/api/access/tokens',{client_id:ext.j.id,scopes:['models']});
r=await j('/v1/models',{headers:{Authorization:'Bearer '+modTok.j.token}});
ok('models scope lists models',r.r.status===200);
r=await chat({model:'mock/tool-1',messages:[{role:'user',content:'x'}]},
 {Authorization:'Bearer '+modTok.j.token,'Content-Type':'application/json'});
ok('models scope cannot inference',r.r.status===403&&r.j.error.code==='insufficient_scope');
// silent paid: ceiling 0 blocks, chain falls to free, estimate + cumulative enforce
r=await chat({model:'openrouter/acme/paid-1',messages:[{role:'user',content:'paid?'}],nika:{classification:'public'}});
ok('$0 ceiling never serves paid (maps free)',r.r.status===200&&r.j.nika.hub_model!=='openrouter/acme/paid-1'&&r.j.nika.cost_usd===0);
await post('/api/chains',{name:'paidfree',model_ids:['openrouter/acme/paid-1','openrouter/acme/free-1:free']});
r=await chat({model:'auto:paidfree',messages:[{role:'user',content:'chain '+(++seq)}],nika:{classification:'public'}});
ok('chain skips paid at $0, free serves',r.r.status===200&&r.j.nika.hub_model==='openrouter/acme/free-1:free');
await post('/api/settings',{paid_ceiling_usd:'0.000001'});
r=await chat({model:'openrouter/acme/paid-1',max_tokens:1000,messages:[{role:'user',content:'paid est'}],nika:{classification:'public'}});
ok('estimate over ceiling never serves paid',r.r.status===200&&r.j.nika.hub_model!=='openrouter/acme/paid-1');
await post('/api/settings',{paid_ceiling_usd:'1'});
r=await chat({model:'openrouter/acme/paid-1',messages:[{role:'user',content:'paid ok '+(++seq)}],nika:{classification:'public'}});
ok('paid within ceiling serves + cost calc',r.r.status===200&&Math.abs(r.j.nika.cost_usd-0.0004)<1e-12
 &&r.j.nika.capacity_class==='paid');
let traffic=(await j('/api/traffic')).j;
ok('paid cost recorded on request',traffic.requests.some(x=>x.upstream_model==='acme/paid-1'&&Math.abs(x.cost_usd-0.0004)<1e-12));
await post('/api/settings',{paid_ceiling_usd:'0.0004'});
r=await chat({model:'openrouter/acme/paid-1',messages:[{role:'user',content:'paid again'}],nika:{classification:'public'}});
ok('cumulative at ceiling never serves next paid',r.r.status===200&&r.j.nika.hub_model!=='openrouter/acme/paid-1');
await post('/api/settings',{paid_ceiling_usd:'0'});
// failover walks 401/403/400/404 models
for(const [id,up] of [['f401','fail-401'],['f403','fail-403'],['f400','fail-400'],['f404','fail-404'],['good','tool-1']]){
 await post('/api/providers',{id:'prov-'+id,name:id,base_url:`http://127.0.0.1:${mp}/v1`});
 await post('/api/models',{id:id+'/m',provider_id:'prov-'+id,upstream_id:up,capacity_class:'free'});}
await post('/api/chains',{name:'walk46',model_ids:['f401/m','f403/m','f400/m','f404/m','good/m']});
r=await chat({model:'auto:walk46',messages:[{role:'user',content:'walk '+(++seq)}],nika:{classification:'public'}});
ok('failover walks 401/403/400/404 to good model',r.r.status===200&&r.j.nika.hub_model==='good/m'
 &&r.j.nika.fallback===true&&r.j.nika.attempts>=5);
// multiple keys: first key 401, second key serves same model
await post('/api/providers',{id:'multi',name:'Multi',base_url:`http://127.0.0.1:${mp}/v1`,api_key:'bad-key'});
await post('/api/providers/multi/keys',{api_key:'good-key',label:'second'});
await post('/api/models',{id:'multi/m1',provider_id:'multi',upstream_id:'multi-1',capacity_class:'free'});
r=await chat({model:'multi/m1',messages:[{role:'user',content:'multi '+(++seq)}],nika:{classification:'public'}});
ok('failover walks multiple keys same model',r.r.status===200&&r.j.nika.hub_model==='multi/m1'&&r.j.nika.attempts>=2);
srv.kill();mock.close();
console.log(`wave46: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
